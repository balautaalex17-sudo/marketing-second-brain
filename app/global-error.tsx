"use client";

export default function GlobalError() {
  return (
    <html lang="en">
      <body>
        <main className="shell">
          <section className="card stack" role="alert">
            <h1>Something went wrong</h1>
            <p>
              Try again. If the problem continues, share the time of the error with the project
              owner.
            </p>
          </section>
        </main>
      </body>
    </html>
  );
}
