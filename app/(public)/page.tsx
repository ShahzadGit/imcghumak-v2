import EventsSection from "@/components/home/EventsSection";
import FAQsSection from "@/components/home/FAQsSection";
import HeroSection from "@/components/home/HeroSection";
import PrincipalMessage from "@/components/home/PrincipalMessage";
import StatisticsSection from "@/components/home/StatisticsSection";
import TestimonialsSection from "@/components/home/TestimonialsSection";
import { Metadata } from "next";

export const metadata: Metadata = {
  description:
    "Welcome to IMCG Humak - Islamabad's premier girls college offering Pre-Medical, Pre-Engineering & Computer Science programs. Apply for admission today!",
  alternates: {
    canonical: "https://imcghumak.edu.pk/",
  },
};

// FAQPage structured data for rich search results
const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What is the admission process for IMCG Humak?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "The admission process begins with submitting an online application form along with required documents including previous academic records, CNIC/B-Form, and passport-size photographs. After document verification, students appear for an entrance test followed by a merit-based selection.",
      },
    },
    {
      "@type": "Question",
      name: "What programs and subjects are offered at IMCG Humak?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "IMCG Humak offers comprehensive programs in Pre-Medical, Pre-Engineering, Computer Science, and Humanities groups. We provide quality education in subjects including Biology, Chemistry, Physics, Mathematics, Computer Science, and various elective subjects.",
      },
    },
    {
      "@type": "Question",
      name: "What facilities are available for students?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Our institution is equipped with modern facilities including well-furnished classrooms, advanced science and computer laboratories, a comprehensive library with digital resources, sports facilities, and a dedicated auditorium for events.",
      },
    },
    {
      "@type": "Question",
      name: "Are there any scholarship or financial aid opportunities?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes, IMCG Humak offers merit-based scholarships for outstanding students who demonstrate exceptional academic performance. Additionally, we provide need-based financial assistance to deserving students from economically disadvantaged backgrounds.",
      },
    },
    {
      "@type": "Question",
      name: "What extracurricular activities are available?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "We believe in holistic education and offer a wide range of extracurricular activities including sports competitions, debates and public speaking clubs, science exhibitions, cultural events, literary societies, and community service programs.",
      },
    },
  ],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <main>
        <HeroSection />
        <StatisticsSection />
        <PrincipalMessage />
        <EventsSection />
        <TestimonialsSection />
        <FAQsSection />
      </main>
    </>
  );
}
