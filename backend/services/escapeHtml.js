const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
module.exports = (value) => String(value).replace(/[&<>"']/g, (char) => entities[char]);
