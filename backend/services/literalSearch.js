module.exports = (query) => new RegExp(query.replace(/[.*+?^$()|{}[\]\\]/g, "\\$&"), "i");
