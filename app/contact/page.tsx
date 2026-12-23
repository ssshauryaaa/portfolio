import type { Metadata } from "next";
import CustomCursor from "../components/CustomCursor";
import ContactBoard from "./ContactBoard";

export const metadata: Metadata = {
  title: "Contact — shaurya",
  description: "Analogue Contact Board - A-01",
};

export default function ContactPage() {
  return (
    <>
      <CustomCursor />
      <ContactBoard />
    </>
  );
}
