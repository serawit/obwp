module.exports = {
  apps: [
    {
      name: "report-backend",
      script: "server/server.js",
      cwd: "./",
    },
    {
      name: "report-frontend",
      script: "npm",
      args: "run dev",
      cwd: "./client",
      interpreter: "cmd.exe"
    }
  ]
};