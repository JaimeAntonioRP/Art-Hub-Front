import Link from "next/link";

/** Página o obra que no existe (o que ya no está publicada), dentro del sitio con su cabecera y pie. */
export default function NotFound() {
  return (
    <main className="section not-found">
      <div className="wrap">
        <p className="eyebrow">Error 404</p>
        <h1>No encontramos esta página</h1>
        <p className="muted">
          Puede que la obra ya no esté publicada o que el enlace esté incompleto. La colección tiene todas las obras disponibles.
        </p>
        <div className="blk-actions">
          <Link href="/obras" className="btn btn-gold btn-lg">Ver la colección</Link>
          <Link href="/" className="btn btn-outline-dark btn-lg">Ir al inicio</Link>
        </div>
      </div>
    </main>
  );
}
