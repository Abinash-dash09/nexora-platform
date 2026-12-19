# Nexora UI upgrade: what to change and where

Easiest way: unzip this project and copy the whole `frontend/src` folder over yours.
Manual way: follow the steps below. Line numbers refer to your PREVIOUS files
(before this upgrade). All paths are inside `frontend/src/`.

## A. Add 5 new files (copy them from this zip, folder `frontend/src/components/`)
- Toast.tsx          (toast notifications)
- CountUp.tsx        (animated number counters)
- Skeleton.tsx       (shimmer loading placeholders)
- CommandPalette.tsx (Ctrl+K search)
- EmptyState.tsx     (animated empty screens)

## B. index.css : paste at the very END of the file (after line 1143)
Copy everything from the comment "UI upgrades v2" to the end of the file in this zip's
`frontend/src/index.css` (about 350 lines: cursor glow, animated border, toasts, palette,
skeleton, empty state, page transition, pulse dot).

## C. utils/motion.ts : cursor glow
Find (line ~60):   /* ---------- click / tap ring ---------- */
Paste ABOVE it the block that starts with "cursor glow: tell each card where the pointer is".

## D. App.tsx
1. After line 6  (import { ThemeProvider } ...) add:
   import { ToastProvider } from './components/Toast';
2. Line 37 `<ThemeProvider>` : add a line right after it:  <ToastProvider>
3. Line 68 `</AuthProvider>` : add a line right after it: </ToastProvider>

## E. layouts/AppLayout.tsx
1. Line 1: change to
   import React, { useEffect, useState } from 'react';
2. After line 10 (import { Backdrop } ...) add:
   import { CommandPalette } from '../components/CommandPalette';
3. After line 49 (const [searchQuery, setSearchQuery] = useState('');) add:
   const [paletteOpen, setPaletteOpen] = useState(false);
   useEffect(() => {
     const onKey = (e: KeyboardEvent) => {
       if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
         e.preventDefault();
         setPaletteOpen((o) => !o);
       }
     };
     window.addEventListener('keydown', onKey);
     return () => window.removeEventListener('keydown', onKey);
   }, []);
4. Line 169: replace  <kbd>⌘K</kbd>  with
   <kbd onClick={() => setPaletteOpen(true)} className="cursor-pointer" title="Open command palette">Ctrl K</kbd>
5. Line 207: replace  <Outlet />  with
   <div key={location.pathname} className="page-enter">
     <Outlet />
   </div>
6. Just above the comment {/* Right-side profile drawer */} (line ~211) add:
   <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} pages={visibleNav} />

## F. pages/CommandCentrePage.tsx (animated counters, skeleton, live dots)
1. After line 38 (import { api } ...) add:
   import { CountUp } from '../components/CountUp';
   import { SkeletonCard } from '../components/Skeleton';
2. Line 76: replace the `<div key={i} className="nexora-card p-5 h-32 animate-pulse" />` with
   <SkeletonCard key={i} />
3. Line ~186, inside the KPI header, after `<span>{k.label}</span>` add:
   {k.label === 'Present today' && <span className="live-dot ml-auto" title="Live" />}
4. Line ~191: replace
   <div className="text-3xl font-bold tracking-tight">{k.value}</div>
   with
   <div className="text-3xl font-bold tracking-tight">
     <CountUp value={Number(k.value) || 0} />
   </div>
5. Line ~355 (bottom row KPI cards): replace the label span and value div with
   <span className="text-xs text-slate-400">
     {k.label === 'Active AI Investigations' && <span className="live-dot orange mr-2" />}
     {k.label}
   </span>
   ...and  <div className="text-2xl font-bold mt-2"><CountUp value={Number(k.value) || 0} /></div>

## G. pages/ApprovalsPage.tsx (toasts, skeleton, empty state)
1. Line 3: add `Inbox` to the lucide import.
2. After line 5 add the three imports: useToast (../components/Toast),
   EmptyState (../components/EmptyState), SkeletonCard (../components/Skeleton).
3. After `const qc = useQueryClient();` (line 31) add:  const toast = useToast();
4. Replace the decideMut `onSuccess` line (line 42) with the onSuccess + onError block
   (see nexora-ui-upgrades.patch, ApprovalsPage hunk "@@ -41").
5. Replace the "Loading approvals..." card (line 67) with two <SkeletonCard />.
6. Replace the "No approval requests found" card (line 69) with the <EmptyState .../> version.

## H. pages/EmployeesPage.tsx (skeleton rows, empty state)
1. Line 3: add `Users` to the lucide import.
2. After line 6 add: imports of SkeletonRows (../components/Skeleton) and EmptyState.
3. Line 134: replace the "Loading employees..." <tr> with  <SkeletonRows rows={7} cols={7} />
4. After the `})}` that closes the employee list (line ~185), before </tbody>,
   paste the `{!isLoading && data?.items?.length === 0 && (...)}` block.

The exact code of every change is in nexora-ui-upgrades.patch (standard diff format).
