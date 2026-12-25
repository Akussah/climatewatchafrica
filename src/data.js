export const SITE_NAME = "Climate Watch Africa";
export const SITE_TAGLINE = "Informing. Engaging. Inspiring Action.";
export const YOUTUBE_CHANNEL_ID = "UCv483oev4TfoAy0IrblkEbg";
export const YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@CLIMATEWATCHAFRICA";
export const YOUTUBE_LIVE_EMBED_URL = `https://www.youtube-nocookie.com/embed/live_stream?channel=${YOUTUBE_CHANNEL_ID}&rel=0`;

export const navigation = [
  { label: "Home", to: "/", key: "home" },
  { label: "About Us", to: "/about", key: "about" },
  { label: "Our Work", to: "/work", key: "work" },
  { label: "Programmes", to: "/programs", key: "programs" },
  { label: "Newsroom", to: "/news", key: "news" },
  { label: "Research & Policy", to: "/research", key: "knowledge" },
  { label: "Get Involved", to: "/get-involved", key: "involved" }
];

export const dropdowns = {
  about: {
    title: "About Climate Watch Africa",
    intro: "Our purpose, values and approach to public-interest climate communication.",
    image: "/cwa-media/IMG_0383.jpg",
    imageAlt: "Climate Watch Africa representatives at a partnership discussion",
    items: [
      ["Who We Are", "Our institutional description and purpose.", "/about#who-we-are"],
      ["Our Mission & Vision", "The future we are working towards.", "/about#vision"],
      ["Our Values", "Principles that guide our work.", "/about#values"],
      ["Our Approach", "Evidence, African perspectives and participation.", "/about#approach"],
      ["Our Story", "Founding history and milestones will be added when verified.", "/about#history"],
      ["Leadership & Governance", "Details will be published when approved.", "/about#leadership"]
    ]
  },
  work: {
    title: "Six connected areas of work",
    intro: "Journalism, research, learning and public engagement work together to strengthen climate action.",
    items: [
      ["Climate Journalism", "Reporting, investigations, features and storytelling.", "/work/journalism"],
      ["Training & Capacity", "Climate communication and media development.", "/work/capacity"],
      ["Dialogue & Policy", "Constructive engagement on climate priorities.", "/work/dialogue"],
      ["Research & Accountability", "Evidence and public-interest analysis.", "/work/research"],
      ["Community & Inclusion", "African voices, youth and community participation.", "/work/inclusion"],
      ["Partnerships & Sustainability", "Collaboration and institutional development.", "/work/partnerships"]
    ]
  },
  programs: {
    title: "Proposed programmes",
    intro: "These initiatives are under development. Activities and availability will be confirmed before launch.",
    items: [
      ["Climate Accountability Watch", "Proposed investigative and accountability journalism initiative.", "/programs#climate-accountability-watch", "megaphone"],
      ["African Climate Stories", "Proposed community-centred storytelling initiative.", "/programs#african-climate-stories", "leaf"],
      ["Climate Media Academy", "Proposed training and mentoring initiative.", "/academy", "users"],
      ["Climate Watch Dialogue", "Proposed climate dialogue initiative.", "/programs#climate-watch-dialogue", "users"],
      ["Climate Watch Research and Policy", "Proposed research and policy initiative.", "/research", "lightbulb"],
      ["Climate Watch Community Voices", "Proposed community participation initiative.", "/programs#community-voices", "house"],
      ["Green Futures Africa", "Proposed initiative; scope and status to be confirmed.", "/programs#green-futures-africa", "leaf"],
      ["Climate Stories to Policy", "Proposed initiative connecting climate storytelling and policy engagement.", "/programs#climate-stories-to-policy", "lightbulb"]
    ]
  },
  news: {
    title: "Climate and environment through our lens",
    intro: "Read the latest reporting and visit the original source for Climate Watch Online stories.",
    items: [
      ["Latest Stories", "The newest climate and environment reporting.", "/news"],
      ["Investigations", "Public-interest accountability journalism.", "/news?topic=investigations"],
      ["Features & Interviews", "People-centred reporting and perspectives.", "/news?topic=features"],
      ["Editorials & Explainers", "Analysis and context for climate issues.", "/news?topic=analysis"],
      ["Press Releases", "Statements and organisational updates.", "/news?type=press"],
      ["Multimedia", "Video and visual storytelling.", "/live"]
    ],
    feature: {
      eyebrow: "Independent source",
      title: "Climate Watch Online",
      text: "Open the original publisher for full reports and source context.",
      image: "/cwa-media/IMG_0423.jpg",
      to: "/news"
    }
  },
  knowledge: {
    title: "Research, learning and resources",
    intro: "Find research and policy materials, learning opportunities and resources as they become available.",
    items: [
      ["Research & Policy", "Reports, policy briefs and analysis.", "/research"],
      ["Climate Finance & Accountability", "Evidence and analysis on climate finance and environmental accountability.", "/research#climate-finance"],
      ["Climate Media Academy", "Proposed training and mentorship initiative.", "/academy"],
      ["Resources", "Institutional and climate information resources.", "/resources"],
      ["Reports & Publications", "Published materials from Climate Watch Africa.", "/research#publications"],
      ["Watch Live", "Climate conversations and broadcasts.", "/live"]
    ]
  },
  involved: {
    title: "Be part of the climate conversation",
    intro: "Connect with Climate Watch Africa about events, partnership, participation or a story.",
    items: [
      ["Events & Dialogue", "Upcoming activities and published event reports.", "/events"],
      ["Partnerships", "Explore opportunities for collaboration.", "/partnerships"],
      ["Editorial & Story Enquiries", "Contact the organisation about journalism.", "/contact?subject=editorial"],
      ["Training Enquiries", "Ask about training and learning opportunities.", "/contact?subject=training"],
      ["Volunteer & Contribute", "Share your skills and interests.", "/volunteer"],
      ["Support Our Work", "Ask about approved ways to contribute.", "/donations"],
      ["Contact Us", "General and institutional enquiries.", "/contact"]
    ],
    feature: {
      eyebrow: "Make a difference",
      title: "Your next step starts here.",
      text: "Volunteer, collaborate or help make community climate action possible.",
      image: "/cwa-media/IMG_0360.jpg",
      to: "/volunteer"
    }
  }
};

export const programDetails = {
  "climate-media": {
    title: "Climate Media",
    icon: "megaphone",
    image: "https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=1400&q=85",
    body: "Climate Media advances credible climate reporting through news, investigative journalism, features, editorials and multimedia storytelling. It centres African voices, evidence and solutions while strengthening public understanding and climate accountability."
  },
  "climate-academy": {
    title: "Climate Academy",
    icon: "users",
    image: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1400&q=85",
    body: "Climate Academy develops the next generation of climate journalists and communicators through training, mentoring, fellowships and capacity development grounded in editorial integrity and evidence-based reporting."
  },
  "environmental-education": {
    title: "Environmental Education",
    icon: "leaf",
    image: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1400&q=85",
    body: "Climate education should help people understand what is changing, why it matters and what action is possible. We create welcoming ways for young people and communities to build knowledge and share what they learn."
  },
  "climate-advocacy": {
    title: "Climate Advocacy",
    icon: "megaphone",
    image: "https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1400&q=85",
    body: "Young people deserve a meaningful voice in decisions about their future. Climate Watch Africa supports youth participation, public awareness and constructive advocacy for fair climate solutions."
  },
  "tree-planting-restoration": {
    title: "Tree Planting & Restoration",
    icon: "tree",
    image: "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1400&q=85",
    body: "Healthy landscapes need more than a day of planting. We champion thoughtful restoration, local stewardship and long-term care for trees and green spaces."
  },
  "youth-empowerment": {
    title: "Youth Empowerment",
    icon: "users",
    image: "https://images.unsplash.com/photo-1529390079861-591de354faf5?auto=format&fit=crop&w=1400&q=85",
    body: "Young climate leaders need the confidence, skills and relationships to turn concern into action. Our approach puts youth leadership and shared learning at the centre."
  },
  "community-sustainability": {
    title: "Community Sustainability",
    icon: "house",
    image: "https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?auto=format&fit=crop&w=1400&q=85",
    body: "Sustainable change grows from local knowledge. We work towards practical community action that strengthens resilience and makes care for the environment part of everyday life."
  },
  "green-innovation": {
    title: "Green Innovation",
    icon: "lightbulb",
    image: "https://images.unsplash.com/photo-1497435334941-8c899ee9e8e9?auto=format&fit=crop&w=1400&q=85",
    body: "A greener future needs ideas that work in real places. We encourage young people to explore, test and share creative approaches to climate challenges."
  }
};

export const pageContent = {
  about: {
    title: "Credible information. African voices. Public action.",
    subtitle: "About Climate Watch Africa",
    summary: "Climate Watch Africa is an independent African climate media, journalism, research and public-engagement organisation committed to advancing climate awareness, environmental accountability, climate justice and sustainable development.",
    image: "/cwa-media/IMG_0383.jpg"
  },
  mission: {
    title: "A just, sustainable and climate-resilient Africa.",
    subtitle: "Our mission",
    summary: "To advance climate awareness, environmental accountability and public participation across Africa through independent journalism, research, storytelling, media capacity development, strategic communication, community engagement and partnerships.",
    image: "/cwa-media/IMG_0423.jpg"
  }
};
