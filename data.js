/* ============================================================
   CV data.
   SEED_DATA   — your original CV (saved as the "original-cv" version).
   TEMPLATE_DATA — generic blank template used by "Reset".
   ============================================================ */
window.SEED_DATA = {
  header: {
    name: "DAVIDE LIU",
    title: "DATA SCIENTIST & AI ENGINEER"
  },
  photo: "images/davide_liu_v1.jpeg",
  contact: [
    { id: "c1", icon: "phone",   label: "+86 18810797912",       href: "tel:+8618810797912" },
    { id: "c2", icon: "email",   label: "davide97ls@gmail.com",  href: "mailto:davide97ls@gmail.com" },
    { id: "c3", icon: "globe",   label: "Personal website",      href: "https://davide97l.github.io" },
    { id: "c4", icon: "github",  label: "Github",                href: "https://github.com/davide97l" },
    { id: "c5", icon: "scholar", label: "Google scholar",        href: "https://scholar.google.com/citations?user=dR2UZ94AAAAJ&hl=en" },
    { id: "c6", icon: "linkedin", label: "LinkedIn",             href: "" }
  ],
  summary: "Entrepreneurial technologist with deep AI expertise and a strong business instinct. As Founder & CEO of SparseMind, I lead a Beijing AI company turning brain-inspired sparse training research into deployable systems that slash the cost of running large models on existing hardware. Previously a research scientist at SenseTime and trained at Tsinghua, I bring over 7 years across reinforcement learning, large language models and data science — leading teams, publishing research, and shipping products used at scale. I thrive at the intersection of business and technology: spotting opportunities, building fast, and converting technical breakthroughs into measurable commercial value.",
  experience: [
    {
      id: "e0",
      role: "CEO and Chief AI Scientist",
      company: "SparseMind",
      href: "https://www.sparsemind.ai/",
      location: "China",
      start: "Jan 2026",
      end: "Dec 2026",
      highlights: [
        "Co-founded and led a sparse AI algorithms and infrastructure company commercialising Cannistraci–Hebb Training (CHT), a topology-driven sparse training method to develop a more efficient brain-inspired AI.",
        "Own the full path from research strategy to business model and enterprise validation — roadmap, pricing and productisation, and the customer deployments that prove it — while building investor and client relationships end to end: fundraising and due diligence, enterprise POCs, partner co-design, and pitching at investor forums and industry conferences.",
        "Our sparse LLMs achieve up to 1.65× prefill speedup with ~40% energy savings on NVIDIA GPUs at 50% semi-structured sparsity, and up to 2.89x speedup at 25% semi-structured sparsity on Chinese sparse accelerators.",
        "We published over 10 papers on sparse training accepted at top conferences, including Nature, NIPS, ICLR, and ICML."
      ]
    },
    {
      id: "e1",
      role: "AI researcher",
      company: "X-Tech",
      href: "https://www.linkedin.com/company/%E4%BA%A4%E5%8F%89%E7%A7%91%E6%8A%80-%E5%8C%97%E4%BA%AC-%E6%9C%89%E9%99%90%E5%85%AC%E5%8F%B8/about/",
      location: "China",
      start: "May 2024",
      end: "Dec 2025",
      highlights: [
        "Inference and fine-tuning of large foundational models for time series forecasting, focusing on predicting future values of financial assets using historical data. Leveraging model predictions to generate asset allocation strategies and optimize portfolio decision-making processes.",
        "Developed and fine-tuned AI agents to generate financial reports, predict future values of financial indicators, and provide actionable insights by integrating historical data, market news and reports, combined with RAG, and advanced prompt engineering."
      ]
    },
    {
      id: "e2",
      role: "AI researcher",
      company: "SenseTime",
      href: "https://www.sensetime.com/en",
      location: "China",
      start: "Jun 2021",
      end: "Apr 2024",
      highlights: [
        "Main developer of DI-engine, a distributed and scalable decision intelligence engine supporting 40+ deep reinforcement learning algorithms and 60+ environments. GitHub stars increased from 300+ to 2000+ during my tenure.",
        "Developed an AI agent to automatically generate short videos from text prompts. The agent boasts capabilities in text and voice generation, music and video creation, and automatic captioning. Generated over 80 videos with up to 8k views each on Chinese social media platforms.",
        "Fine-tuned open LLama model to create a chatbot on financial data, achieving an accuracy of 93% on a Q&A benchmark through rigorous testing and language modeling evaluation."
      ]
    },
    {
      id: "e3",
      role: "Senior Data Scientist",
      company: "Genify",
      href: "https://www.genify.ai",
      location: "China/UAE",
      start: "Oct 2019",
      end: "Jun 2021",
      highlights: [
        "Led 3 research teams comprised of 3+ members from diverse backgrounds and time zones, successfully driving the development of cutting-edge research projects on data mining, recommender systems, and NER. Published 7 papers at top international conferences.",
        "Designed and implemented a transformer-based banking products recommendation system that outperforms state-of-the-art baselines, achieving top-1 and top-5 precision of 98.9% and 40.2%, respectively, on a financial dataset provided by Bank Santander.",
        "Utilized machine learning and big data technologies to cluster financial transactions and user behavior, deriving valuable business insights. The tool is currently used by the company."
      ]
    }
  ],
  education: [
    {
      id: "ed1",
      degree: "Master degree",
      school: "Tsinghua University",
      period: "Sep 2019 - June 2021",
      location: "Beijing, China",
      field: "Computer Science"
    },
    {
      id: "ed2",
      degree: "Bachelor degree",
      school: "Padova University",
      period: "Sep 2016 - July 2019",
      location: "Padova, Italy",
      field: "Computer Science"
    }
  ],
  languages: ["Italian", "English", "Chinese"],
  achievements: [
    "4 times Spartan Race China national champion",
    "Marathon sub 2h30"
  ],
  skills: [
    "Python",
    "SQL",
    "Machine Learning",
    "Deep Learning",
    "Large Language Models (LLMs)",
    "LLM Fine-tuning & Inference Optimization",
    "Retrieval-Augmented Generation (RAG)",
    "Prompt Engineering",
    "Reinforcement Learning",
    "Data Mining & Recommender Systems",
    "Big Data",
    "APIs & Integration"
  ]
};

/* Generic blank template — used by the "Reset" button. */
window.TEMPLATE_DATA = {
  header: {
    name: "YOUR NAME",
    title: "JOB TITLE"
  },
  photo: "",
  contact: [
    { id: "c1", icon: "phone",   label: "+00 000 000 0000", href: "" },
    { id: "c2", icon: "email",   label: "you@email.com",     href: "" },
    { id: "c3", icon: "globe",   label: "Website",           href: "" },
    { id: "c4", icon: "linkedin", label: "LinkedIn",         href: "" }
  ],
  summary: "Write a short summary of your experience, skills and what you can bring to a data-driven organization.",
  experience: [
    {
      id: "e1",
      role: "Job title",
      company: "Company",
      href: "",
      location: "City, Country",
      start: "Start date",
      end: "End date",
      highlights: ["Describe a key achievement with numbers or outcomes."]
    }
  ],
  education: [
    {
      id: "ed1",
      degree: "Degree",
      school: "University",
      period: "Start - End",
      location: "City, Country",
      field: "Field of study"
    }
  ],
  languages: ["Language 1", "Language 2"],
  achievements: [],
  skills: [],
  strengths: []
};
