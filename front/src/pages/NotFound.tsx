import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="container" style={{ textAlign: 'center', paddingBlock: '5rem' }}>
      <p style={{ fontSize: '4rem', fontWeight: 800, color: 'var(--primary)' }}>404</p>
      <h1 style={{ fontSize: '1.6rem', marginBlock: '0.5rem 1rem' }}>No encontramos esa página</h1>
      <p style={{ marginBottom: '1.5rem' }}>Puede que el enlace esté mal escrito o que la página ya no exista.</p>
      <Link to="/" className="btn btn-primary">Volver al inicio</Link>
    </main>
  );
}
