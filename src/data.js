export const SITE_NAME = "Climate Watch Africa";
export const SITE_TAGLINE = "Youth-Led Climate Organisation";
export const YOUTUBE_CHANNEL_ID = "UCv483oev4TfoAy0IrblkEbg";
export const YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@CLIMATEWATCHAFRICA";
export const YOUTUBE_LIVE_EMBED_URL = `https://www.youtube-nocookie.com/embed/live_stream?channel=${YOUTUBE_CHANNEL_ID}&rel=0`;

export const navigation = [
  { label: "Home", to: "/", key: "home" },
  { label: "About Us", to: "/about", key: "about" },
  { label: "Our Mission", to: "/mission", key: "mission" },
  { label: "Programs", to: "/programs", key: "programs" },
  { label: "Projects & Impact", to: "/projects", key: "projects" },
  { label: "News & Blog", to: "/news", key: "news" },
  { label: "Watch Live", to: "/live", key: "live" },
  { label: "Get Involved", to: "/get-involved", key: "involved" },
  { label: "Contact", to: "/contact", key: "contact" }
];

export const dropdowns = {
  about: {
    title: "Get to know Climate Watch Africa",
    intro: "Meet the people and principles behind independent African climate communication.",
    image: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=720&q=82",
    imageAlt: "Young people coming together outdoors",
    items: [
      ["Who We Are", "An independent African climate media organisation.", "/about#who-we-are"],
      ["Our Vision & Mission", "The future we are working towards.", "/about#vision"],
      ["Our History", "How the Climate Watch Africa journey began.", "/about#history"],
      ["Our Team", "The people putting purpose into action.", "/about#team"],
      ["Board & Leadership", "Guidance, accountability and shared leadership.", "/about#leadership"],
      ["Partners & Supporters", "Working together for lasting change.", "/about#partners"]
    ]
  },
  programs: {
    title: "Programs for a living planet",
    intro: "Evidence, journalism, training and public engagement — shaped for Africa.",
    items: [
      ["Climate Media", "Independent news, investigations and climate storytelling.", "/programs/climate-media", "megaphone"],
      ["Climate Academy", "Training, mentoring and fellowships for communicators.", "/programs/climate-academy", "users"],
      ["Environmental Education", "Make climate knowledge practical and accessible.", "/programs#environmental-education", "leaf"],
      ["Climate Advocacy", "Bring youth voices into climate conversations.", "/programs#climate-advocacy", "megaphone"],
      ["Tree Planting & Restoration", "Care for green spaces and local ecosystems.", "/programs#tree-planting-restoration", "tree"],
      ["Youth Empowerment", "Grow the skills and confidence to lead.", "/programs#youth-empowerment", "users"],
      ["Community Sustainability", "Build resilience through locally led action.", "/programs#community-sustainability", "house"],
      ["Green Innovation", "Turn sustainable ideas into everyday solutions.", "/programs#green-innovation", "lightbulb"]
    ]
  },
  projects: {
    title: "Action that grows from the ground up",
    intro: "Explore the work, learning and stories that move climate action forward.",
    items: [
      ["Ongoing Projects", "Discover initiatives currently taking shape.", "/projects#ongoing"],
      ["Completed Projects", "Look back at activities and outcomes.", "/projects#completed"],
      ["Project Locations", "See where community action is happening.", "/projects#locations"],
      ["Our Impact", "Progress, learning and impact reporting.", "/projects#impact"],
      ["Success Stories", "The people and ideas behind change.", "/projects#stories"],
      ["Reports & Publications", "Read our learning and publications.", "/projects#publications"]
    ],
    feature: {
      eyebrow: "A featured area of work",
      title: "Community-led climate resilience",
      text: "Local knowledge and youth leadership belong at the heart of climate solutions.",
      image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=82",
      to: "/projects#ongoing"
    }
  },
  news: {
    title: "Stories, ideas and updates",
    intro: "Follow climate action, community voices and upcoming opportunities.",
    items: [
      ["Latest News", "Updates from Climate Watch Africa.", "/news"],
      ["Blog Articles", "Ideas and perspectives on climate action.", "/news?type=blog"],
      ["Press Releases", "Statements and organisational updates.", "/news?type=press"],
      ["Events & Activities", "Join a workshop, gathering or campaign.", "/events"],
      ["Media Gallery", "Explore imagery and media highlights.", "/projects#gallery"],
      ["Publications", "Guides, reports and learning resources.", "/projects#publications"]
    ]
  },
  involved: {
    title: "There is a place for you in climate action",
    intro: "Bring your time, skills, ideas or support to a community building a greener future.",
    items: [
      ["Become a Volunteer", "Share your energy and make a difference.", "/volunteer"],
      ["Become a Member", "Join a growing youth climate community.", "/membership"],
      ["Partner With Us", "Build a collaboration with shared purpose.", "/partnerships"],
      ["Support Our Campaigns", "Help amplify credible African climate reporting.", "/get-involved#campaigns"],
      ["Donate", "Ask about supporting our work.", "/donations"],
      ["Start an Initiative", "Bring a climate idea to your community.", "/get-involved#start-initiative"]
    ],
    feature: {
      eyebrow: "Make a difference",
      title: "Your next step starts here.",
      text: "Volunteer, collaborate or help make community climate action possible.",
      image: "https://images.unsplash.com/photo-1531206715517-5c0ba140b2b8?auto=format&fit=crop&w=900&q=82",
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
    summary: "Climate Watch Africa is an independent African climate media, journalism, storytelling, research and public engagement organisation.",
    image: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1400&q=85"
  },
  mission: {
    title: "A just, informed and climate-resilient Africa.",
    subtitle: "Our mission",
    summary: "We advance climate awareness, environmental accountability and public participation across Africa through independent journalism, research, storytelling and strategic partnerships.",
    image: "https://images.unsplash.com/photo-1531206715517-5c0ba140b2b8?auto=format&fit=crop&w=1400&q=85"
  }
};
