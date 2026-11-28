module.exports = {
  apps: [
    {
      name: 'argg-publications',
      cwd: __dirname,
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3010 -H 127.0.0.1',
      instances: 1,
      env: { NODE_ENV: 'production' },
      max_memory_restart: '700M',
    },
  ],
};
