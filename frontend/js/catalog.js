// Starter data is shared by the web preview and the database initializer.
const portfolioCatalog = [
  {
    "title": "Image Super-Resolution",
    "category": "Computer vision",
    "description": "A side-by-side comparison of AI upscaling and conventional image resizing, with a closer look at the details each method preserves.",
    "details": "Enlarging an image can blur fine edges and textures. I built a Gradio interface where you can upload a photo and compare a pretrained Real-ESRGAN model with bicubic resizing at 2× or 4× scale.\n\nLarge images can run out of GPU memory. I split the work into smaller tiles so the model can process a section at a time.\n\nFor a closer comparison, the app includes two quality metrics. PSNR measures differences between pixel values, while SSIM compares local structure and contrast. I use the side-by-side images to see what the numbers might miss.",
    "tech": [
      "Python",
      "PyTorch",
      "Real-ESRGAN",
      "Gradio"
    ],
    "githubUrl": "https://github.com/AAbhishek21062001/-AI-Image-Super-Resolution",
    "liveUrl": "",
    "visual": "vision"
  },
  {
    "title": "Snehal Bus Service",
    "category": "Full-stack web",
    "description": "A school transport website for Nagpur families to check pickup routes, find schools and manage registrations for their children.",
    "details": "Before signing up for school transport, parents want to know whether a bus serves their school and picks up near home. I put the school list and pickup routes on the public site so those questions come first.\n\nI built the parent account flow with Node.js, Express and MongoDB. Parents can sign in, reset a forgotten password by email and use a dashboard to manage their children’s registrations.\n\nThe project brought the public pages and the account dashboard together. I worked on both the forms a parent uses and the server routes that store their information.",
    "tech": [
      "JavaScript",
      "Node.js",
      "Express",
      "MongoDB"
    ],
    "githubUrl": "",
    "liveUrl": "",
    "visual": "transit"
  },
  {
    "title": "Telegram Quiz Bot",
    "category": "AI & automation",
    "description": "A Telegram bot that turns a topic, a photo or a few pages of a PDF into practice questions with explanations.",
    "details": "I wanted a way to revise a specific part of a chapter without having to retype it. In a Telegram chat, a student can send a topic, upload a photo or pick the pages of a PDF they want to study.\n\nI used pypdf for documents, Pillow for images and Gemini to generate questions. The chat lets students choose a language and difficulty level before they start.\n\nThe answer review includes explanations so students can revisit the reasoning behind a question and decide what to practise next.",
    "tech": [
      "Python",
      "Gemini",
      "Telegram Bot API",
      "pypdf",
      "Pillow"
    ],
    "githubUrl": "https://github.com/AAbhishek21062001/TELEGRAM-BOT",
    "liveUrl": "",
    "visual": "quiz"
  }
];
if (typeof module !== 'undefined') module.exports = portfolioCatalog;
else window.portfolioCatalog = portfolioCatalog;
