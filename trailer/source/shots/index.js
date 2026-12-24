export async function open(name) {
  const [file, part] = name.split('.'), module = await import(`/film/shots/${file}.js`);
  return (part ? module[part] : module.default)();
}
