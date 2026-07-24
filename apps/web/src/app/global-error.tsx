"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <main className="not-found-page">
          <p className="eyebrow">Something went wrong</p>
          <h1>We could not open this part of The Circle.</h1>
          <p>Your contribution has not been changed. You can safely try the page again.</p>
          <button className="button button-primary" type="button" onClick={reset}>Try again</button>
        </main>
      </body>
    </html>
  );
}
