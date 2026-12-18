import Link from "next/link";

export default function NotFound() {
  return (
    <div className="panel center">
      <h1 className="h1">404</h1>
      <p className="h3">GAME OVER</p>
      <p className="muted">This page has been defeated.</p>
      <Link href="/" className="btn btn-primary">
        CONTINUE?
      </Link>
    </div>
  );
}
