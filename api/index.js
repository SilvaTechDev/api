const { app, appReady } = require("../dist/index.cjs");

let ready = false;

module.exports = async (req, res) => {
  if (!ready) {
    await appReady;
    ready = true;
  }
  return app(req, res);
};
