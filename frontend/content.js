/* All text, links and images of the site live here.
   Leave a link empty ("") and its button is simply not shown.
   Without an image, a project shows a cover made from its stack. */
const CONTENT = {
  name: ["Ivan", "Zymalov"],
  role: "Junior Backend Developer",
  lead: "I build REST APIs and the databases behind them, and I can take a project through to a working interface.",
  location: "St. John's, Canada",
  education: "Keyin College, Full-Stack Web Developer Program, December 2025",
  portrait: "portrait.webp",    // the person, cut out, transparent background
  backdrop: "backdrop.webp",    // the blurred city behind the person
  resume: "Ivan_Zymalov_Resume.pdf",
  email: "izymalov@gmail.com",
  github: "https://github.com/donat19",
  linkedin: "https://www.linkedin.com/in/ivan-zymalov/",

  // image: file in this folder, about 1600x1000. demo: link to the running project.
  projects: [
    { title: "SaaS Task Manager", text: "Task tracker with accounts, admin and user roles, search and an audit log of changes.",
      stack: ["Node.js", "Express", "SQLite", "React"], github: "https://github.com/donat19/SaaS-Task-Manager", demo: "", image: "" },
    { title: "Airport Backend", text: "REST API for flights, airlines, aircraft and gates, with unit tests and Swagger docs.",
      stack: ["Java", "Spring Boot", "MySQL", "Docker"], github: "https://github.com/donat19/airport-backend", demo: "", image: "" },
    { title: "Airport Frontend", text: "Arrivals and departures boards for passengers, plus an admin area for managing flights.",
      stack: ["React", "Tailwind CSS", "JavaScript"], github: "https://github.com/donat19/airport-frontend", demo: "", image: "" },
    { title: "Portfolio Platform", text: "This site: a CSS 3D cube and a Node.js server with no frameworks.",
      stack: ["JavaScript", "Node.js", "CSS"], github: "https://github.com/donat19/portfolio-platform", demo: "", image: "" },
    { title: "Piano App", text: "Browser piano that generates sound in real time and plays from the keyboard.",
      stack: ["JavaScript", "Web Audio API"], github: "", demo: "", image: "" },
  ],

  skills: {
    Frontend: ["React", "Tailwind CSS", "HTML", "CSS"],
    Backend: ["Node.js", "Express", "Spring Boot", "REST APIs"],
    Data: ["PostgreSQL", "MongoDB", "MySQL", "SQLite"],
    Tools: ["Docker", "Git", "GitHub"],
    Languages: ["JavaScript", "Python", "Java", "SQL"],
  },
};
