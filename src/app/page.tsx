import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col">
      {/* Hero Section */}
      <section className="flex-1 flex flex-col items-center justify-center px-4 py-20">
        <div className="max-w-4xl text-center space-y-8">
          {/* Logo/Title */}
          <h1 className="text-6xl md:text-7xl font-bold tracking-tight">
            <span className="text-glow text-verse-glow">VERSE</span>
            <span className="text-white">WEAVER</span>
          </h1>
          
          <p className="text-xl md:text-2xl text-muted-foreground max-w-2xl mx-auto">
            Your AI Game Master for collaborative storytelling in the Star Citizen universe.
          </p>

          {/* Value Props */}
          <div className="grid md:grid-cols-3 gap-6 pt-8">
            <div className="p-6 rounded-lg bg-card border border-border">
              <div className="text-3xl mb-3">🎙️</div>
              <h3 className="font-semibold text-lg mb-2">Voice-First</h3>
              <p className="text-sm text-muted-foreground">
                Speak naturally. The AI listens and weaves your actions into an evolving story.
              </p>
            </div>
            
            <div className="p-6 rounded-lg bg-card border border-border">
              <div className="text-3xl mb-3">🌌</div>
              <h3 className="font-semibold text-lg mb-2">Lore-Accurate</h3>
              <p className="text-sm text-muted-foreground">
                Built on Star Citizen&apos;s universe. Real locations, factions, and ships.
              </p>
            </div>
            
            <div className="p-6 rounded-lg bg-card border border-border">
              <div className="text-3xl mb-3">📖</div>
              <h3 className="font-semibold text-lg mb-2">Export & Share</h3>
              <p className="text-sm text-muted-foreground">
                Turn your adventures into content. Export for social media or long-form stories.
              </p>
            </div>
          </div>

          {/* CTA */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center pt-8">
            <Link
              href="/create"
              className="px-8 py-4 bg-verse-glow text-verse-void font-semibold rounded-lg hover:bg-verse-glow/90 transition-colors glow-blue"
            >
              Create Your Character
            </Link>
            <Link
              href="/dashboard"
              className="px-8 py-4 bg-secondary text-secondary-foreground font-semibold rounded-lg hover:bg-secondary/80 transition-colors"
            >
              Continue Story
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-4 bg-card/50 border-t border-border">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">How It Works</h2>
          
          <div className="space-y-8">
            <div className="flex gap-6 items-start">
              <div className="flex-shrink-0 w-12 h-12 rounded-full bg-verse-glow/20 text-verse-glow flex items-center justify-center font-bold text-xl">
                1
              </div>
              <div>
                <h3 className="font-semibold text-xl mb-2">Create Your Character</h3>
                <p className="text-muted-foreground">
                  Answer a few questions about your pilot. Where are you from? What drives you? 
                  How do you handle trouble? The AI builds your story around who you are.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="flex-shrink-0 w-12 h-12 rounded-full bg-verse-glow/20 text-verse-glow flex items-center justify-center font-bold text-xl">
                2
              </div>
              <div>
                <h3 className="font-semibold text-xl mb-2">Get Your Mission</h3>
                <p className="text-muted-foreground">
                  The AI Game Master presents you with story hooks, missions, and NPCs that fit 
                  your character and play style. These become objectives in actual Star Citizen gameplay.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="flex-shrink-0 w-12 h-12 rounded-full bg-verse-glow/20 text-verse-glow flex items-center justify-center font-bold text-xl">
                3
              </div>
              <div>
                <h3 className="font-semibold text-xl mb-2">Play & Report</h3>
                <p className="text-muted-foreground">
                  Go do the thing in Star Citizen. Then tell the AI what happened. It weaves your 
                  actions into the ongoing narrative, creating consequences and new opportunities.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="flex-shrink-0 w-12 h-12 rounded-full bg-verse-glow/20 text-verse-glow flex items-center justify-center font-bold text-xl">
                4
              </div>
              <div>
                <h3 className="font-semibold text-xl mb-2">Build Your Legend</h3>
                <p className="text-muted-foreground">
                  Your story persists across sessions. NPCs remember you. Choices have consequences. 
                  Export your story for social media, org lore, or just to remember your adventures.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-border text-center text-sm text-muted-foreground">
        <p>
          Verseweaver is a fan project and is not affiliated with Cloud Imperium Games or Roberts Space Industries.
        </p>
        <p className="mt-2">
          Star Citizen® is a registered trademark of Cloud Imperium Rights LLC.
        </p>
      </footer>
    </main>
  );
}
