import { appUrl } from "./config";

Object.assign(process.env, {
  DATABASE_URL: appUrl,
  // One connection, so tests prove that nothing leaks between its users.
  DATABASE_POOL_SIZE: "1",
  APP_URL: "http://localhost:3000",
  AUTH_SECRET: "test-only-secret-test-only-secret",
  SMTP_URL: "smtp://localhost:51025",
  EMAIL_FROM: "thanal@example.test",
});
