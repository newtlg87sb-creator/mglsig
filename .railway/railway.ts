import { defineRailway, project, service } from "railway/iac";

export default defineRailway(() => {
  const GOLD = service("GOLD", {
    build: { buildCommand: "npm install", buildEnvironment: "V3", builder: "RAILPACK" },
    deploy: {
      startCommand: "npm start",
      restartPolicyType: "ON_FAILURE",
      restartPolicyMaxRetries: 10,
    },
    replicas: { "asia-southeast1-eqsg3a": 1 },
    networking: { privateNetworkEndpoint: "gold" },
  });

  return project("lively-encouragement", {
    id: "5267ad24-1296-4860-9459-ea8e710d70eb",
    variables: { managed: false },
    resources: [GOLD],
  });
});
