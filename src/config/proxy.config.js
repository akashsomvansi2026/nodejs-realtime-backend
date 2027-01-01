export function configureProxy(app) {
    // Render public ingress is the only trusted hop. Local direct traffic trusts none.
    const hops = process.env.TRUST_PROXY_HOPS ?? (process.env.RENDER === "true" ? "1" : "0");
    if (!["0", "1"].includes(hops)) {
        throw new Error("TRUST_PROXY_HOPS must be 0 or 1");
    }
    app.set("trust proxy", Number(hops) || false);
}
