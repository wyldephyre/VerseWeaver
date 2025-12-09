# VERSEWEAVER - Learning Guide

**Purpose:** This document provides detailed explanations, analogies, and educational content for learning Verseweaver's codebase and patterns. It's designed for human learning, not AI agent reference.

**For AI agents:** See `docs/agent.md` for concise reference material.

**For quick reference:** If you need code patterns without explanations, see the CODE PATTERNS section in `docs/agent.md`.

---

## TABLE OF CONTENTS

1. [Patterns Explained](#patterns-explained)
2. [Common Mistakes Explained](#common-mistakes-explained)
3. [Glossary with Context](#glossary-with-context)
4. [Why We Made These Choices](#why-we-made-these-choices)

---

## PATTERNS EXPLAINED

This section explains each pattern in detail, with step-by-step breakdowns and real-world analogies.

### NAMING CONVENTIONS - Why Names Matter

**What it is:** Rules for how we name things in code. Like having a filing system - everything has a place and a name.

**Why it matters:** Good names make code readable. Bad names make code confusing. It's like the difference between a folder labeled "Important Stuff" vs "Tax Documents 2024".

#### Files Are Like Addresses

Think of file names like street addresses:
- **Clear address:** "123 Main Street" - You know exactly where to go
- **Confusing address:** "That place near the tree" - Not helpful

**Our rules:**
- **API routes:** Always named `route.ts` (Next.js requirement - like every house on a street has the same house number format)
- **Components:** `CharacterCard.tsx` - PascalCase, describes what it is (like "Blue House" vs "house")
- **Utilities:** `password-utils.ts` - kebab-case, describes what it does (like "kitchen-tools" vs "KitchenTools")

**Example:**
```
❌ Bad: file1.ts, stuff.ts, thing.tsx
✅ Good: character-service.ts, CharacterCard.tsx, use-voice.ts
```

**Why:** When you see `CharacterCard.tsx`, you know it's a component that displays a character card. When you see `file1.ts`, you have no idea what it does.

#### Variables Are Like Labels

Think of variables like labels on boxes:
- **Good label:** "User Email Address" - Clear what's inside
- **Bad label:** "data" - Could be anything

**Our rules:**
- **Variables:** `camelCase` - First word lowercase, rest capitalized
  - Example: `userName`, `sessionData`, `characterList`
  - Like: "blue box", "red box", "green box" - all boxes, different colors

**Why camelCase?** It's the JavaScript standard. Everyone uses it, so your code looks familiar to other developers.

**Common mistakes:**
```typescript
❌ const d = ...;           // Too short, unclear
❌ const user_name = ...;   // Wrong style (snake_case)
❌ const UserName = ...;    // Wrong style (PascalCase - that's for types)
✅ const userName = ...;    // Perfect!
```

#### Functions Are Like Actions

Functions do things, so name them like actions:
- **Good:** `createUser()`, `validateEmail()`, `getCharacter()`
- **Bad:** `doStuff()`, `process()`, `handle()`

**Pattern:** Verb + Noun
- `create` + `User` = `createUser`
- `validate` + `Email` = `validateEmail`
- `get` + `Character` = `getCharacter`

**Why:** When you see `createUser()`, you know it creates a user. When you see `doStuff()`, you have to read the code to understand.

#### Constants Are Like Signs

Constants are values that never change, like road signs:
- **Good:** `MAX_RETRIES = 3`, `SESSION_DURATION = 30`
- **Bad:** `maxRetries = 3` (looks like a variable)

**Pattern:** `UPPER_SNAKE_CASE` - All caps, words separated by underscores
- Like highway signs: "SPEED LIMIT 65" - Clear, stands out

**Why all caps?** It signals "this never changes" - like a stop sign never changes.

---

### FILE ORGANIZATION - Like Organizing a Filing Cabinet

**What it is:** How we arrange files in folders. Like organizing documents - you don't put tax forms in the recipe folder.

**Why it matters:** Easy to find things. When you need authentication code, you know it's in `src/lib/auth/`.

#### The Mental Model

Think of your codebase like a library:
- **Books (components)** go in the Components section
- **Reference books (utilities)** go in the Library section
- **New books (API routes)** go in the API section

**Our structure:**
```
src/
├── app/              # Pages and API routes (the main building)
│   ├── api/          # API routes (like service desks)
│   └── dashboard/    # Pages (like rooms)
├── components/       # Reusable UI pieces (like furniture)
├── lib/              # Utilities (like tools in a toolbox)
└── types/            # Type definitions (like labels/categories)
```

**Why this structure?** Next.js App Router requires `app/` folder. Everything else is our choice, but this structure is common and familiar.

#### API Routes - Like Service Desks

API routes are like service desks at a building:
- Each desk handles one type of request
- Desks are organized by department
- Each desk has the same structure

**Pattern:**
```
src/app/api/
  ├── auth/              # Authentication department
  │   ├── login/         # Login desk
  │   │   └── route.ts   # The actual service (always named route.ts)
  │   └── register/      # Registration desk
  │       └── route.ts
  └── characters/        # Characters department
      └── [id]/          # Dynamic desk (handles any character ID)
          └── route.ts
```

**Why `route.ts`?** Next.js looks for files named `route.ts` to create API endpoints. It's like every service desk has a sign that says "Service Desk" - Next.js looks for that sign.

**Common mistake:**
```
❌ src/app/api/auth/login.ts        # Next.js won't find this
✅ src/app/api/auth/login/route.ts  # Next.js finds this
```

---

### IMPORT ORDER - Like Organizing Your Workspace

**What it is:** The order we write `import` statements. Like organizing your desk - tools on the left, papers in the middle, reference books on the right.

**Why it matters:** Makes code easier to read. You can quickly see what external libraries you're using vs your own code.

#### The Four Groups

Think of imports like organizing supplies:

1. **External libraries** (things you installed)
   - Like: "Store-bought tools"
   - Example: `import { z } from 'zod';`

2. **Internal utilities** (your own helper code)
   - Like: "Your own tools"
   - Example: `import db from '@/lib/db';`

3. **Types** (TypeScript definitions)
   - Like: "Labels and categories"
   - Example: `import type { Character } from '@/types';`

4. **Constants** (values that don't change)
   - Like: "Fixed settings"
   - Example: `const MAX_RETRIES = 3;`

**Why this order?** 
- External libraries first = "What do I need from outside?"
- Internal utilities second = "What do I have available?"
- Types third = "What shapes am I working with?"
- Constants last = "What fixed values do I need?"

**Example:**
```typescript
// Group 1: External (from npm packages)
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

// Group 2: Internal (our own code)
import db from '@/lib/db';
import { requireSession } from '@/lib/auth/session';

// Group 3: Types (TypeScript definitions)
import type { Character, ApiResponse } from '@/types';

// Group 4: Constants (fixed values)
const MAX_RETRIES = 3;
const SESSION_DURATION = 30 * 24 * 60 * 60 * 1000;
```

**Common mistake:**
```typescript
❌ // Mixed up order - hard to read
import db from '@/lib/db';
import { z } from 'zod';
import type { Character } from '@/types';
import { NextRequest } from 'next/server';
```

---

### COMPONENT STRUCTURE - Like Building with LEGO Blocks

**What it is:** The order we write code inside React components. Like following instructions to build a LEGO set - there's a right order.

**Why it matters:** Predictable structure = easy to read. When you see a component, you know where to find hooks, handlers, effects, and the render.

#### The Four Sections

Think of a component like a recipe:

1. **Setup (Hooks)** - Get your ingredients ready
2. **Actions (Event Handlers)** - What you do with ingredients
3. **Side Effects (useEffect)** - Things that happen automatically
4. **Result (Return/JSX)** - What you serve

**Pattern:**
```typescript
'use client'; // Only if you need interactivity

// Step 1: Get your ingredients (imports)
import { useState, useEffect } from 'react';
import type { Character } from '@/types';

// Step 2: Define what you're making (props interface)
interface CharacterCardProps {
  character: Character;
  onSelect: (id: string) => void;
}

// Step 3: Build the component
export function CharacterCard({ character, onSelect }: CharacterCardProps) {
  // SECTION 1: Setup - Get ingredients ready (hooks)
  const [isSelected, setIsSelected] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // SECTION 2: Actions - What you do (event handlers)
  const handleClick = () => {
    setIsSelected(true);
    onSelect(character.id);
  };
  
  // SECTION 3: Side effects - Automatic things (useEffect)
  useEffect(() => {
    // This runs when component mounts or dependencies change
    console.log('Character loaded:', character.name);
  }, [character.name]);
  
  // SECTION 4: Result - What you show (JSX/return)
  return (
    <div onClick={handleClick}>
      <h3>{character.name}</h3>
      {isSelected && <p>Selected!</p>}
    </div>
  );
}
```

**Why this order?**
- Hooks first = Set up state before you use it
- Handlers second = Define actions before you call them
- Effects third = Set up automatic behaviors
- Return last = Render is the final step

**Common mistake:**
```typescript
❌ // Wrong order - trying to use state before defining it
export function Component() {
  return <div>{name}</div>; // Error: name not defined yet!
  const [name, setName] = useState('');
}
```

---

### API RESPONSE PATTERN - Like a Standard Form

**What it is:** Every API response follows the same shape. Like filling out a form - same fields every time, just different values.

**Why it matters:** Predictable responses = easy to handle. Frontend always knows what to expect.

#### The Two Shapes

Think of API responses like two types of mail:

1. **Success letter** - Has good news
2. **Error letter** - Has bad news

Both letters have the same format, just different content.

**Pattern:**
```typescript
// Success - like a "Your order shipped!" email
{
  success: true,
  data: {
    // Your actual data here
    id: "123",
    name: "John"
  }
}

// Error - like a "Something went wrong" email
{
  success: false,
  error: "User not found"
}
```

**Why this shape?**
- `success: boolean` = Quick check: "Did it work?" (true/false)
- `data?: T` = The good stuff (only if success)
- `error?: string` = What went wrong (only if failure)

**Real-world analogy:** Like a traffic light:
- Green (success: true) = Go, here's your data
- Red (success: false) = Stop, here's the error

**Common mistake:**
```typescript
❌ // Inconsistent - sometimes has 'result', sometimes 'data'
{ result: user }           // First response
{ data: character }        // Second response - different key!
{ payload: story }         // Third response - different again!

✅ // Consistent - always 'data' on success
{ success: true, data: user }
{ success: true, data: character }
{ success: true, data: story }
```

---

### ERROR HANDLING - Like Safety Nets

**What it is:** Code that catches problems before they crash your app. Like having a safety net under a tightrope walker.

**Why it matters:** Things go wrong. Network fails, database errors, invalid input. Error handling keeps your app running.

#### The Try/Catch Pattern

Think of try/catch like:
- **Try** = "I'm going to attempt this risky thing"
- **Catch** = "If it fails, here's my backup plan"

**Pattern:**
```typescript
try {
  // Step 1: Try the risky thing
  const user = await db.user.findUnique({ where: { id } });
  
  // Step 2: Check if it worked
  if (!user) {
    // Step 3: Handle the "not found" case
    return NextResponse.json(
      { success: false, error: 'User not found' },
      { status: 404 }
    );
  }
  
  // Step 4: Success! Return the data
  return NextResponse.json({
    success: true,
    data: user
  });
  
} catch (error) {
  // Step 5: Something unexpected went wrong
  console.error('Database error:', error); // Log for debugging
  return NextResponse.json(
    { success: false, error: 'Failed to fetch user' }, // Generic message for user
    { status: 500 }
  );
}
```

**Why this pattern?**
1. **Try the operation** - Attempt to get the user
2. **Check the result** - Did we actually get a user?
3. **Handle expected errors** - User not found = 404
4. **Handle unexpected errors** - Database crashed = 500
5. **Log for debugging** - So you can fix it later
6. **Show generic message** - Don't expose internal details

**Real-world analogy:** Like ordering food:
- Try: "I'll have the burger"
- Check: "Do you have burgers?" (expected error - menu item)
- Catch: "Kitchen is on fire!" (unexpected error - system failure)

**Common mistakes:**
```typescript
❌ // No error handling - app crashes if database fails
const user = await db.user.findUnique({ where: { id } });
return NextResponse.json({ data: user });

❌ // Exposing internal errors - security risk
catch (error) {
  return NextResponse.json({ error: error.stack }); // Shows database details!
}

✅ // Proper error handling
try {
  const user = await db.user.findUnique({ where: { id } });
  if (!user) {
    return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: user });
} catch (error) {
  console.error('Error:', error);
  return NextResponse.json({ success: false, error: 'Failed to fetch' }, { status: 500 });
}
```

---

### DATABASE QUERIES - Like Asking Questions

**What it is:** Code that asks the database for information. Like asking a librarian for a book.

**Why it matters:** Most of our app is getting data from the database. Understanding queries is crucial.

#### The Mental Model

Think of database queries like questions:
- **Find one** = "Do you have this specific book?"
- **Find many** = "Show me all books by this author"
- **Create** = "Add this new book to the library"
- **Update** = "Change this book's title"
- **Delete** = "Remove this book"

#### Find One - Looking for a Specific Thing

**Pattern:**
```typescript
// Step 1: Ask the question
const user = await db.user.findUnique({
  where: { id: userId }, // "Find the user with this ID"
});

// Step 2: Check if you got an answer
if (!user) {
  // Step 3: Handle "not found"
  return NextResponse.json(
    { success: false, error: 'User not found' },
    { status: 404 }
  );
}

// Step 4: Use the result
return NextResponse.json({ success: true, data: user });
```

**Why check for null?** `findUnique` returns `null` if nothing found. Like asking "Do you have this book?" and getting "No" - you need to handle that.

**Real-world analogy:** Like looking up a phone number:
- You ask: "What's John's number?"
- Database: "Here it is" or "I don't have that"
- You check: Did I get a number?
- You use it: Call the number (or say "not found")

#### Find Many - Getting a List

**Pattern:**
```typescript
// Get all characters for a user, newest first, limit to 10
const characters = await db.character.findMany({
  where: { userId },           // Filter: "Only this user's characters"
  orderBy: { createdAt: 'desc' }, // Sort: "Newest first"
  take: 10,                    // Limit: "Only 10 results"
});
```

**Breaking it down:**
- `where` = Filter (like "only red books")
- `orderBy` = Sort (like "alphabetical")
- `take` = Limit (like "only 5 books")

**Why these options?**
- `where` = Narrow down results (don't get everything)
- `orderBy` = Control order (newest first, alphabetical, etc.)
- `take` = Prevent huge responses (don't return 10,000 records)

**Real-world analogy:** Like asking a librarian:
- "Show me all mystery books" (`where: { genre: 'mystery' }`)
- "Sort by newest" (`orderBy: { published: 'desc' }`)
- "Just the first 5" (`take: 5`)

#### Create - Adding New Data

**Pattern:**
```typescript
// Step 1: Prepare the data
const newCharacter = {
  userId: session.user.id,
  name: 'John Pilot',
  profession: 'Bounty Hunter',
  // ... other fields
};

// Step 2: Create it
const character = await db.character.create({
  data: newCharacter,
});

// Step 3: Return the created thing
return NextResponse.json({
  success: true,
  data: character, // Prisma returns the created record with ID
});
```

**Why return the created record?** It includes the auto-generated ID and timestamps. Like getting a receipt with the order number.

**Real-world analogy:** Like filling out a form and submitting it:
- You fill: Name, email, etc.
- You submit: Form goes to database
- You get back: Confirmation with your new ID number

---

### AUTHENTICATION PATTERNS - Like ID Checks

**What it is:** Code that verifies "who are you?" before allowing actions. Like showing ID to enter a building.

**Why it matters:** Not everything should be public. Some actions need to know who's doing them.

#### Three Types of Routes

Think of routes like three types of doors:

1. **Public door** - Anyone can enter (no ID check)
2. **Private door** - Must show ID (required auth)
3. **VIP door** - ID optional, but you get better service if you have one

#### Public Route - No ID Needed

**Pattern:**
```typescript
export async function GET() {
  // No authentication check
  // Anyone can access this
  const publicData = await getPublicData();
  return NextResponse.json({ success: true, data: publicData });
}
```

**When to use:** Public information, landing pages, public APIs.

**Real-world analogy:** Like a public park - anyone can enter.

#### Protected Route - ID Required

**Pattern:**
```typescript
export async function POST(request: NextRequest) {
  // Step 1: Check ID (throws error if not authenticated)
  const session = await requireSession();
  
  // Step 2: Now we know who they are
  const userId = session.user.id;
  
  // Step 3: Use their ID in the operation
  const character = await db.character.create({
    data: {
      userId, // Link to the authenticated user
      name: 'New Character',
      // ...
    },
  });
  
  return NextResponse.json({ success: true, data: character });
}
```

**Why `requireSession()`?** It throws an error if not authenticated. Like a bouncer - no ID, no entry. The error automatically returns 401.

**Real-world analogy:** Like a members-only club - must show membership card.

#### Optional Auth Route - ID Optional

**Pattern:**
```typescript
export async function GET() {
  // Step 1: Try to get ID (doesn't throw if missing)
  const session = await getSession();
  
  // Step 2: Check if we got an ID
  if (session) {
    // Step 3: Show personalized content
    const personalizedData = await getPersonalizedData(session.user.id);
    return NextResponse.json({ success: true, data: personalizedData });
  } else {
    // Step 4: Show public content
    const publicData = await getPublicData();
    return NextResponse.json({ success: true, data: publicData });
  }
}
```

**Why this pattern?** Some features work for everyone, but are better if you're logged in. Like a store - anyone can browse, but members get discounts.

**Real-world analogy:** Like a museum - free for all, but members get special exhibits.

---

### VALIDATION PATTERNS - Like Quality Control

**What it is:** Checking that data is correct before using it. Like inspecting produce before buying - you check it's good quality.

**Why it matters:** Users make mistakes. Malicious users send bad data. Validation catches problems early.

#### The Validation Process

Think of validation like a checklist:
1. **Check format** - Is it the right shape? (email looks like email)
2. **Check rules** - Does it meet requirements? (password is long enough)
3. **Check content** - Is it valid? (email actually exists)

**Pattern:**
```typescript
// Step 1: Define what "good" looks like
const schema = z.object({
  email: z.string().email('Must be a valid email'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain uppercase letter'),
  age: z.number().int().min(18, 'Must be 18 or older'),
});

// Step 2: Get the data from request
const body = await request.json();

// Step 3: Check if it's "good"
const parsed = schema.safeParse(body);

// Step 4: Handle the result
if (!parsed.success) {
  // Step 5: Tell user what's wrong
  return NextResponse.json(
    {
      success: false,
      error: parsed.error.errors[0].message, // First error message
    },
    { status: 400 }
  );
}

// Step 6: Use the validated data (now we know it's safe)
const { email, password, age } = parsed.data;
```

**Breaking it down:**
- `z.object({...})` = "This data should have these fields"
- `z.string().email()` = "This field is a string that must be an email"
- `z.string().min(8)` = "This string must be at least 8 characters"
- `safeParse()` = "Check if data matches, but don't throw error"
- `parsed.success` = "Did it pass validation?"

**Why validate?**
1. **User mistakes** - They type email wrong, we catch it
2. **Security** - Malicious users send bad data, we reject it
3. **Database safety** - Invalid data can break database
4. **Better errors** - Tell user exactly what's wrong

**Real-world analogy:** Like a bouncer checking IDs:
- Check format: "Is this actually an ID?" (not a library card)
- Check rules: "Are you 21+?" (age requirement)
- Check content: "Is this ID valid?" (not expired, not fake)

**Common mistake:**
```typescript
❌ // No validation - dangerous!
const { email, password } = await request.json();
await db.user.create({ data: { email, password } });
// What if email is not an email? What if password is empty?

✅ // With validation - safe!
const parsed = schema.safeParse(body);
if (!parsed.success) {
  return NextResponse.json({ success: false, error: 'Invalid input' }, { status: 400 });
}
const { email, password } = parsed.data; // Now we know it's valid
```

---

### ASYNC/AWAIT PATTERN - Like Waiting in Line

**What it is:** Code that waits for slow operations (like database queries) to finish. Like waiting for your coffee order - you don't stand there doing nothing, you wait.

**Why it matters:** Database queries take time. Network requests take time. We need to wait for them, but not block everything else.

#### The Mental Model

Think of async/await like ordering food:
- **Order** = Start the async operation (`await db.user.findUnique(...)`)
- **Wait** = Operation happens (database searches)
- **Receive** = Get the result (user data or error)

**Pattern:**
```typescript
// Step 1: Mark function as async (can wait for things)
async function getUserData(userId: string) {
  // Step 2: Wait for database query
  const user = await db.user.findUnique({
    where: { id: userId },
  });
  
  // Step 3: Use the result (this only runs after query finishes)
  return user;
}
```

**Breaking it down:**
- `async` = "This function can wait for things"
- `await` = "Wait here until this finishes"
- After `await` = "This code only runs after the wait is done"

**Why await?** Without it, you'd get a Promise (a "ticket" for future data) instead of the actual data. Like getting a receipt instead of your coffee.

**Real-world analogy:** Like ordering at a restaurant:
- You order: "I'll have the burger" (start async operation)
- You wait: Kitchen makes burger (operation happens)
- You receive: Burger arrives (get result)

**Common mistake:**
```typescript
❌ // Forgot await - get Promise instead of data
const user = db.user.findUnique({ where: { id } });
console.log(user.name); // Error: user is a Promise, not a User!

✅ // With await - get actual data
const user = await db.user.findUnique({ where: { id } });
console.log(user.name); // Works: user is a User object
```

---

### STATE MANAGEMENT - Like Remembering Things

**What it is:** Code that remembers values that can change. Like a sticky note that you can update.

**Why it matters:** Components need to remember things: "Is this loading?", "What data do I have?", "Did an error happen?"

#### The useState Pattern

Think of `useState` like a box with a label:
- **Box** = The value (can be anything)
- **Label** = The variable name
- **Update function** = How you change what's in the box

**Pattern:**
```typescript
// Step 1: Create a box with initial value
const [loading, setLoading] = useState(false);
//        ↑        ↑
//     value   update function
//     (box)   (how to change it)

// Step 2: Use the value
if (loading) {
  return <div>Loading...</div>;
}

// Step 3: Update the value
const handleClick = () => {
  setLoading(true);  // Change box contents to true
  // Do something...
  setLoading(false); // Change box contents back to false
};
```

**Why this pattern?**
- `useState` returns two things: the value and the setter
- The setter triggers a re-render when called
- React updates the UI automatically when state changes

**Real-world analogy:** Like a light switch:
- State = Is the light on or off?
- Setter = The switch that changes it
- When you flip the switch, the light updates automatically

---

## COMMON MISTAKES EXPLAINED

### Why Hardcoding is Bad

**The Problem:** Putting values directly in code instead of using environment variables.

**Why it's bad:**
- Can't change values without editing code
- Secrets get committed to git
- Different environments need different values

**Real-world analogy:** Like writing your home address in permanent marker on your car. It works for your house, but what if you move? Or if someone steals your car, they know where you live.

**The Fix:** Use environment variables. Like having a changeable address label - you can update it without changing the car.

---

### Why Exposing Errors is Dangerous

**The Problem:** Showing internal error details to users.

**Why it's bad:**
- Reveals how your system works (security risk)
- Shows database structure (helps attackers)
- Confuses users (they don't need technical details)

**Real-world analogy:** Like a bank showing you their security system details when there's a problem. You don't need to know how the vault works - you just need to know your transaction failed.

**The Fix:** Log errors internally, show generic messages to users. Like a bank: they log the technical issue, but tell you "Transaction failed, please try again."

---

### Why Validation is Critical

**The Problem:** Trusting user input without checking it.

**Why it's bad:**
- Malicious users can send bad data
- Invalid data can crash your app
- Database can be corrupted

**Real-world analogy:** Like accepting packages without checking what's inside. Could be a bomb, could be empty, could be fine - you don't know until you check.

**The Fix:** Always validate with Zod schemas. Like a security checkpoint - everything gets checked before it enters.

---

## GLOSSARY WITH CONTEXT

### API (Application Programming Interface)
**Simple definition:** A way for different programs to talk to each other.

**In our project:** Our frontend (React) talks to our backend (Next.js API routes) using HTTP requests.

**Analogy:** Like a restaurant menu - the menu (API) tells you what you can order (endpoints) and what you'll get back (responses).

---

### ORM (Object-Relational Mapping)
**Simple definition:** A tool that lets you use code objects instead of writing SQL.

**In our project:** Prisma converts our TypeScript code into SQL queries automatically.

**Analogy:** Like a translator - you speak TypeScript, Prisma translates it to SQL for the database.

**Why we use it:** Writing SQL is error-prone. Prisma catches errors before they happen and gives us type safety.

---

### CRUD (Create, Read, Update, Delete)
**Simple definition:** The four basic things you can do with data.

**In our project:** Most API routes do one of these operations on resources (characters, stories, etc.).

**Analogy:** Like a filing cabinet:
- **Create** = Add a new file
- **Read** = Look at a file
- **Update** = Change a file
- **Delete** = Remove a file

---

### Session
**Simple definition:** A way to remember who is logged in.

**In our project:** When you log in, we create a session in the database and send you a cookie. The cookie proves you're logged in.

**Analogy:** Like a wristband at a concert - you get it when you enter (login), you show it to get backstage (protected routes), and you take it off when you leave (logout).

**Why database sessions vs JWTs?** JWTs are like tickets you can't revoke. Sessions are like wristbands - we can cut them off (delete from database) if needed.

---

## WHY WE MADE THESE CHOICES

### Why Prisma Instead of Raw SQL

**The choice:** Use Prisma ORM instead of writing SQL directly.

**Why:**
1. **Type safety** - TypeScript catches errors before code runs
2. **Less code** - Prisma generates a lot of boilerplate for us
3. **Migrations** - Prisma manages database changes automatically
4. **Relations** - Easy to work with connected data

**Trade-off:** Must regenerate client after schema changes, but the type safety is worth it.

**Analogy:** Like using a power drill instead of a hand drill. More setup, but much faster and less error-prone.

---

### Why Session-Based Auth Instead of JWT

**The choice:** Store sessions in database instead of using JSON Web Tokens.

**Why:**
1. **Revocable** - Can immediately log someone out by deleting session
2. **SSR-friendly** - Works better with Next.js server-side rendering
3. **Simpler** - No token expiration complexity
4. **Secure** - HttpOnly cookies can't be stolen by JavaScript

**Trade-off:** Requires database query per request, but negligible for our scale.

**Analogy:** Like a membership card vs a ticket. Cards can be revoked (sessions), tickets can't (JWTs).

---

### Why Docker for Database

**The choice:** Run PostgreSQL in Docker instead of installing it directly.

**Why:**
1. **Isolation** - Doesn't mess with your system
2. **Easy cleanup** - Delete container, everything's gone
3. **Consistent** - Same setup on any machine
4. **Portable** - Move it anywhere easily

**Trade-off:** Requires Docker Desktop running, but worth it for development.

**Analogy:** Like a shipping container - self-contained, easy to move, doesn't affect what's around it.

---

### Why Next.js App Router

**The choice:** Use App Router instead of Pages Router.

**Why:**
1. **Server Components** - Better performance by default
2. **Built-in API routes** - No separate Express server needed
3. **Better TypeScript** - Improved type inference
4. **Modern patterns** - Future-proof architecture

**Trade-off:** Learning curve, but it's the future of Next.js.

**Analogy:** Like a new car model - takes time to learn the new features, but they're better than the old ones.

---

*This guide is a living document. Add more explanations as patterns emerge.*

