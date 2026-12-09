-- La identidad la gestiona Supabase Auth: "userId" es el id del usuario en auth.users.
ALTER TABLE "PersonalProfile" DROP CONSTRAINT IF EXISTS "PersonalProfile_userId_fkey";
DROP TABLE IF EXISTS "User";
