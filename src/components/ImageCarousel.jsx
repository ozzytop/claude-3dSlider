import { useRef, useMemo, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { useControls } from "leva";
import { MathUtils, DoubleSide, PlaneGeometry } from "three/webgpu";
import {
  uv,
  vec2,
  float,
  select,
  smoothstep,
  abs,
  max,
  min,
  length,
  uniform,
  texture as tslTexture,
} from "three/tsl";

function CarouselImage({ url, index, total, onSelect, imageWidth, imageHeight, radius, opacityNode }) {
  const tex = useTexture(url);
  const meshRef = useRef();

  const angle = (index / total) * Math.PI * 2;
  const x = Math.sin(angle) * radius;
  const z = Math.cos(angle) * radius;

  const curvedGeometry = useMemo(() => {
    const geo = new PlaneGeometry(imageWidth, imageHeight, 30, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const a = x / radius;
      pos.setX(i, Math.sin(a) * radius);
      pos.setZ(i, Math.cos(a) * radius - radius);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }, [imageWidth, imageHeight, radius]);

  useEffect(() => () => curvedGeometry.dispose(), [curvedGeometry]);

  const colorNode = useMemo(() => {
    const imgAspect = float(tex.image.width / tex.image.height);
    const planeAspect = float(imageWidth / imageHeight);

    const scaleX = planeAspect.div(imgAspect);
    const scaleY = imgAspect.div(planeAspect);

    const uvWide = uv()
      .mul(vec2(scaleX, 1.0))
      .add(vec2(scaleX.oneMinus().div(2.0), 0.0));
    const uvTall = uv()
      .mul(vec2(1.0, scaleY))
      .add(vec2(0.0, scaleY.oneMinus().div(2.0)));

    const coveredUV = select(imgAspect.greaterThan(planeAspect), uvWide, uvTall);

    return tslTexture(tex, coveredUV);
  }, [tex, imageWidth, imageHeight]);

  useFrame(() => {
    if (!meshRef.current) return;
    meshRef.current.scale.setScalar(MathUtils.lerp(meshRef.current.scale.x, 1.0, 0.08));
  });

  return (
    <mesh
      ref={meshRef}
      position={[x, 0, z]}
      rotation={[0, angle, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(index);
      }}
    >
      <primitive object={curvedGeometry} attach="geometry" />
      <meshBasicNodeMaterial colorNode={colorNode} opacityNode={opacityNode} transparent side={DoubleSide} />
    </mesh>
  );
}

export function ImageCarousel({ images }) {
  const { cornerRadius, friction, dragSensitivity, wheelSensitivity, imageWidth, imageHeight, separation } = useControls("Carousel", {
    imageWidth: { value: 2.2, min: 0.5, max: 5, step: 0.1 },
    imageHeight: { value: 2.2, min: 0.5, max: 5, step: 0.1 },
    separation: { value: 3.5, min: 1.5, max: 10, step: 0.1 },
    cornerRadius: { value: 0.28, min: 0, max: 0.5, step: 0.01 },
    friction: { value: 0.05, min: 0.01, max: 0.3, step: 0.005 },
    dragSensitivity: { value: 0.005, min: 0.001, max: 0.02, step: 0.001 },
    wheelSensitivity: { value: 0.002, min: 0.0005, max: 0.01, step: 0.0005 },
  });

  const cornerRadiusUniform = useMemo(() => uniform(0.28), []);
  useEffect(() => { cornerRadiusUniform.value = cornerRadius; }, [cornerRadius, cornerRadiusUniform]);

  // vec2(1.02) adds a small margin so flat edges are inside the SDF boundary (fully opaque)
  const opacityNode = useMemo(() => {
    const uvCentered = uv().mul(2.0).sub(1.0);
    const q = abs(uvCentered).sub(vec2(1.02).sub(cornerRadiusUniform));
    const sdf = length(max(q, 0.0)).add(min(max(q.x, q.y), 0.0)).sub(cornerRadiusUniform);
    return smoothstep(0.02, -0.02, sdf);
  }, [cornerRadiusUniform]);

  const groupRef = useRef();
  const targetRotationY = useRef(0);
  const frictionRef = useRef(friction);
  const dragSensitivityRef = useRef(dragSensitivity);
  const wheelSensitivityRef = useRef(wheelSensitivity);

  useEffect(() => { frictionRef.current = friction; }, [friction]);
  useEffect(() => { dragSensitivityRef.current = dragSensitivity; }, [dragSensitivity]);
  useEffect(() => { wheelSensitivityRef.current = wheelSensitivity; }, [wheelSensitivity]);

  const { gl } = useThree();

  useEffect(() => {
    let isDragging = false;
    let lastX = 0;

    const onPointerDown = (e) => { isDragging = true; lastX = e.clientX; };
    const onPointerMove = (e) => {
      if (!isDragging) return;
      targetRotationY.current += (e.clientX - lastX) * dragSensitivityRef.current;
      lastX = e.clientX;
    };
    const onPointerUp = () => { isDragging = false; };
    const onWheel = (e) => {
      targetRotationY.current += e.deltaY * wheelSensitivityRef.current;
    };

    gl.domElement.addEventListener("pointerdown", onPointerDown);
    gl.domElement.addEventListener("pointermove", onPointerMove);
    gl.domElement.addEventListener("pointerup", onPointerUp);
    gl.domElement.addEventListener("wheel", onWheel);
    return () => {
      gl.domElement.removeEventListener("pointerdown", onPointerDown);
      gl.domElement.removeEventListener("pointermove", onPointerMove);
      gl.domElement.removeEventListener("pointerup", onPointerUp);
      gl.domElement.removeEventListener("wheel", onWheel);
    };
  }, [gl]);

  const handleSelect = (index) => {
    targetRotationY.current = -(index / images.length) * Math.PI * 2;
  };

  useFrame(() => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y = MathUtils.lerp(
      groupRef.current.rotation.y,
      targetRotationY.current,
      frictionRef.current
    );
  });

  return (
    <group ref={groupRef}>
      {images.map((url, i) => (
        <CarouselImage
          key={url}
          url={url}
          index={i}
          total={images.length}
          onSelect={handleSelect}
          imageWidth={imageWidth}
          imageHeight={imageHeight}
          radius={separation}
          opacityNode={opacityNode}
        />
      ))}
    </group>
  );
}
