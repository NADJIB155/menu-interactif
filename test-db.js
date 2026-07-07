const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({ log: ['query', 'info', 'warn', 'error'] });
async function main() {
  console.log("Connecting...");
  const res = await prisma.order.count();
  console.log("Count:", res);
}
main().catch(console.error).finally(() => prisma.$disconnect());
