export function createSvgoConfig({ removeDimensions = false } = {}) {
  const plugins = [{ name: "preset-default" }];
  if (removeDimensions) {
    plugins.push("removeDimensions");
  }
  return {
    multipass: true,
    plugins,
  };
}

export default createSvgoConfig();
