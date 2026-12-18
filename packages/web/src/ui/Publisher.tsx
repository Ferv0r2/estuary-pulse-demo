// Publisher marks are AI-generated for the fictional publishers in this demo.
const marks = import.meta.glob<string>('../assets/publishers/*.jpg', { eager: true, import: 'default' });
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export function Publisher({ name }: { name: string }) {
  const src = marks[`../assets/publishers/${slug(name)}.jpg`];
  return (
    <span className="publisher">
      {src ? <img className="pub-mark" src={src} width={16} height={16} alt="" /> : <span className="pub-dot" />}
      {name}
    </span>
  );
}
