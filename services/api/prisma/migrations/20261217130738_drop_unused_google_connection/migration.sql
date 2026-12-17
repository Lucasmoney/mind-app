/*
  Warnings:

  - You are about to drop the `google_connections` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "google_connections" DROP CONSTRAINT "google_connections_userId_fkey";

-- DropTable
DROP TABLE "google_connections";
