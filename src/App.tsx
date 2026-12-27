import { PageHead } from "./ui/PageHead";

export function App() {
  return (
    <main className="page">
      <PageHead title={document.title} />
    </main>
  );
}
