/* Gives a Windows .exe its own icon and name. Pure JavaScript, so it also works when building on Linux or Mac. */
const { NtExecutable, NtExecutableResource, Resource, Data } = require('resedit');
/* An .ico file holding one 256 pixel PNG */
const ico = png => { const h = Buffer.alloc(22); h.writeUInt16LE(1, 2); h.writeUInt16LE(1, 4); h.writeUInt16LE(1, 10); h.writeUInt16LE(32, 12); h.writeUInt32LE(png.length, 14); h.writeUInt32LE(22, 18); return Buffer.concat([h, png]); };
module.exports = (data, { png, name, file, author }) => {
  const exe = NtExecutable.from(data, { ignoreCert: true }), res = NtExecutableResource.from(exe);
  if (png) { const b = ico(png), icon = Data.IconFile.from(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); for (const g of Resource.IconGroupEntry.fromEntries(res.entries)) Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, icon.icons.map(i => i.data)); }
  for (const v of Resource.VersionInfo.fromEntries(res.entries)) { for (const l of v.getAllLanguagesForStringValues()) v.setStringValues(l, { ProductName: name, FileDescription: name, CompanyName: author || name, LegalCopyright: author || '', OriginalFilename: file, InternalName: name }); v.outputToResourceEntries(res.entries); }
  res.outputResource(exe); return Buffer.from(exe.generate());
};
