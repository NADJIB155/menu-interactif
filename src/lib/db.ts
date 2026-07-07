import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Full query logging (with bound parameters, which can include customer
// notes/table numbers) is a dev convenience, not something to ship — it's
// noisy and can leak order content into your log aggregator. Production only
// logs warnings and errors.
export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'production' ? ['warn', 'error'] : ['query', 'warn', 'error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db