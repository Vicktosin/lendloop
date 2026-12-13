// Clerk -> Convex authentication. In the Clerk dashboard, create a JWT
// template named "convex". The issuer domain below is this project's Clerk
// frontend API; CLERK_JWT_ISSUER_DOMAIN on the Convex deployment overrides
// it (e.g. for a production Clerk instance with a custom domain).
const authConfig = {
  providers: [
    {
      domain:
        process.env.CLERK_JWT_ISSUER_DOMAIN ??
        "https://accepted-wren-4936.clerk.accounts.dev",
      applicationID: "convex",
    },
  ],
};

export default authConfig;
