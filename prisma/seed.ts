import { AdminRole, PrismaClient } from "@prisma/client";
import { hashPassword } from "../lib/password";

const prisma = new PrismaClient();

const quizQuestions = [
  {
    prompt: "For how many years has Mubadala been supporting tennis?",
    helperText: "A quick warm-up before the real rally begins.",
    options: ["10 years", "15 years", "20 years", "25 years"],
    correctIndex: 2
  },
  {
    prompt: "Which city hosts the Mubadala DC Open?",
    helperText: "Think capital city courts.",
    options: ["Washington, DC", "Miami", "New York", "Indian Wells"],
    correctIndex: 0
  },
  {
    prompt: "What type of surface is traditionally used at the DC tournament?",
    helperText: "A fast summer swing surface.",
    options: ["Grass", "Clay", "Hard court", "Carpet"],
    correctIndex: 2
  },
  {
    prompt: "How many points are needed to win a standard tennis tiebreak?",
    helperText: "Win by two still applies.",
    options: ["5", "7", "9", "11"],
    correctIndex: 1
  },
  {
    prompt: "What score is called when both players have won three points in a game?",
    helperText: "One of tennis' classic terms.",
    options: ["Love", "Deuce", "Advantage", "Break point"],
    correctIndex: 1
  },
  {
    prompt: "What does an ace mean in tennis?",
    helperText: "A serve nobody can touch.",
    options: [
      "A serve that is not returned",
      "A shot that lands out",
      "A let on second serve",
      "A point after a long rally"
    ],
    correctIndex: 0
  }
];

const surveyQuestions = [
  {
    prompt: "How likely are you to attend a Mubadala DC Open match?",
    options: ["Very likely", "Somewhat likely", "Not sure", "Not likely"]
  },
  {
    prompt: "What part of the event experience interests you most?",
    options: ["Matches", "Food and beverage", "Family activities", "Brand activations"]
  },
  {
    prompt: "How did you hear about this trivia experience?",
    options: ["On-site", "Social media", "Email", "Friend or family"]
  },
  {
    prompt: "What would make your event day better?",
    options: []
  }
];

async function main() {
  await prisma.adminUser.upsert({
    where: { email: "admin@example.com" },
    update: {
      role: AdminRole.ADMIN,
      isActive: true
    },
    create: {
      email: "admin@example.com",
      firstName: "Mubadala",
      lastName: "Admin",
      role: AdminRole.ADMIN,
      passwordHash: hashPassword("Admin123!")
    }
  });

  await prisma.adminUser.upsert({
    where: { email: "viewer@example.com" },
    update: {
      role: AdminRole.VIEWER,
      isActive: true
    },
    create: {
      email: "viewer@example.com",
      firstName: "Report",
      lastName: "Viewer",
      role: AdminRole.VIEWER,
      passwordHash: hashPassword("Viewer123!")
    }
  });

  await prisma.siteContent.upsert({
    where: { key: "start" },
    update: {},
    create: {
      key: "start",
      title: "Mubadala DC Open Trivia",
      body: "Step onto the court and test your tennis knowledge for a chance to unlock an exclusive reward.",
      ctaPrimary: "Begin Game"
    }
  });

  await prisma.siteContent.upsert({
    where: { key: "privacy" },
    update: {},
    create: {
      key: "privacy",
      title: "Privacy Policy",
      body: "By continuing, you agree that your details, quiz answers, survey responses, and reward activity may be stored to administer this experience, issue coupon codes, and report aggregate analytics.",
      ctaPrimary: "Accept and Start Quiz"
    }
  });

  await prisma.siteContent.upsert({
    where: { key: "final" },
    update: {},
    create: {
      key: "final",
      title: "Your code is ready",
      body: "Thanks for playing. Copy your reward code and keep exploring the Mubadala DC Open experience.",
      ctaPrimary: "Copy Code"
    }
  });

  await prisma.scoreParameter.deleteMany();
  await prisma.scoreParameter.createMany({
    data: [
      {
        minScore: 0,
        maxScore: 33,
        title: "Rally Starter",
        description: "You are warming up. Keep exploring the courts and sharpen your match-day knowledge."
      },
      {
        minScore: 34,
        maxScore: 67,
        title: "Baseline Pro",
        description: "Solid play. You know your way around the court and stayed in the rally."
      },
      {
        minScore: 68,
        maxScore: 100,
        title: "Center Court Champion",
        description: "Outstanding. You played the quiz with championship-level tennis instincts."
      }
    ]
  });

  const existingQuestions = await prisma.quizQuestion.count();
  if (existingQuestions === 0) {
    for (const [index, question] of quizQuestions.entries()) {
      await prisma.quizQuestion.create({
        data: {
          prompt: question.prompt,
          helperText: question.helperText,
          order: index + 1,
          options: {
            create: question.options.map((label, optionIndex) => ({
              label,
              value: label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
              order: optionIndex + 1,
              isCorrect: optionIndex === question.correctIndex
            }))
          }
        }
      });
    }
  }

  const existingSurveyQuestions = await prisma.surveyQuestion.count();
  if (existingSurveyQuestions === 0) {
    await prisma.surveyQuestion.createMany({
      data: surveyQuestions.map((question, index) => ({
        prompt: question.prompt,
        order: index + 1,
        type: question.options.length ? "single" : "text",
        options: question.options.length ? question.options : undefined
      }))
    });
  }

  const existingCoupons = await prisma.couponCode.count();
  if (existingCoupons === 0) {
    await prisma.couponCode.createMany({
      data: Array.from({ length: 50 }, (_, index) => ({
        code: `MDO-${String(index + 1).padStart(4, "0")}`,
        batchLabel: "Seed batch"
      }))
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
