import { Environment, OrbitControls } from "@react-three/drei";
import { ImageCarousel } from "./ImageCarousel";

const IMAGES = [
  "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800",
  "https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800",
  "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?w=800",
  "https://images.unsplash.com/photo-1433086966358-54859d0ed716?w=800",
  "https://images.unsplash.com/photo-1501854140801-50d01698950b?w=800",
  "https://images.unsplash.com/photo-1518020382113-a7e8fc38eac9?w=800",
  "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800",
  "https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?w=800",
];

export const Experience = () => {
  return (
    <>
      <OrbitControls enablePan={false} />
      <Environment preset="sunset" />
      <ImageCarousel images={IMAGES} />
    </>
  );
};
