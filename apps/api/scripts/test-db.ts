import { config } from "dotenv";

config({
  path: ".env.sandbox",
  override: true,
});

async function main() {
  const { prisma } = await import(
    "../src/infrastructure/database/prisma.js"
  );

  const plans = await prisma.plan.findMany();

  console.log("Connected successfully.");
  console.log(plans);

  await prisma.$disconnect();
}

main().catch(console.error);