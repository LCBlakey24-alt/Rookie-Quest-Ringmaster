# Steam and console release plan

The goal is a game people can wishlist and try on Steam, then buy, with consoles after that. This page says what is done, what Steam and the console makers ask for, and what to build next. Rules and dates were read on 24 December 2026 and change often, so check the linked page before acting on one.

Nothing here has been sent, bought, signed up for or published.

## An honest aim

"AAA" describes games made by hundreds of people over years. Ringmaster cannot match WWE 2K on animation, and a Steam page that hints it does would earn refunds. What it has is something that series does not sell: a whole wrestling world to run, with 3D shows that come out of your own decisions. The aim is a small game that looks finished everywhere a player goes, and never breaks.

## Where the game stands

| | Today |
| --- | --- |
| Desktop game | [Runs as a real program](DESKTOP_BUILD.md) with save files, full screen and a way to quit. Made for Windows and Linux; started on Linux only |
| Works offline | Yes. No page asks the internet for anything |
| Controller | The d-pad and buttons work every page. **Twelve questions still use the system's own pop-up, which a controller cannot answer**, among them starting a new career and releasing a wrestler |
| Steam Deck size, 1280 × 800 | 32 pages measured. None scrolls sideways. The smallest text is 9 pixels, the least Valve allows, and most pages have some at 10 or 11. Valve recommends 12. The writing over the 3D picture was not measured |
| 3D speed | **Never measured on a graphics card.** Everything so far was drawn in software |
| First hour | No tutorial. A new player lands on a booking board with everything on it |
| Unfinished pages | Some pages are sketches that say "Prototype". A reviewer will treat them as placeholders |
| Matches with more than two sides | Simulated and reported, but not shown in 3D |
| Music and sound | All offered as CC0. [What is left to check](AUDIO_CREDITS.md#before-a-commercial-release) |
| Pictures made with AI | Portraits, and some of the arena and menu pictures. A full list is still to be made. Allowed, but [Steam wants it declared](https://partner.steamgames.com/doc/gettingstarted/contentsurvey) and shows it on the store page |

## What Steam asks for

- **An account.** $100 for each game, returned after $1,000 of sales ([fee](https://partner.steamgames.com/doc/gettingstarted/appfee)). A person can sign up without a company. It needs a bank account in the same legal name, tax details and an identity check, and Valve says [new sign-ups are taking longer than usual](https://store.steampowered.com/news/group/4145017/view/696530069632320391). A game cannot be released until [21 days after the fee is paid](https://partner.steamgames.com/doc/gettingstarted/onboarding).
- **A store page.** Send it at least [7 working days before you want it up](https://partner.steamgames.com/doc/store/coming_soon). It must be up for two weeks before release, and for wishlists the sooner the better. It needs a description, five or more 1920 × 1080 screenshots, and [store](https://partner.steamgames.com/doc/store/assets/standard) and [library art](https://partner.steamgames.com/doc/store/assets/libraryassets): 920 × 430, 462 × 174, 1232 × 706, 748 × 896, 600 × 900, 3840 × 1240 with no lettering, and the logo on nothing. A trailer is needed before release, and a wishlist page without one is weak.
- **A demo.** It is [a separate build with its own review](https://partner.steamgames.com/doc/store/application/demos). Steam writes to everyone who has wishlisted the game once, when the demo comes out.
- **Next Fest.** Steam's week of demos. A game can enter [once, ever, and before it is released](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest). February 2027 is cancelled. The next is [14 to 21 June 2027](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/june_2027): sign up by 25 April, send the demo by 10 May to be shown to the press and by 24 May at the latest. One follows in October.
- **A review of the build.** Up to 12 working days in November. [Common reasons to fail](https://partner.steamgames.com/doc/store/review_process): it crashes, it cannot be quit, placeholder text, or a feature on the store page that does not work.
- **Steam Deck** is [checked separately](https://partner.steamgames.com/doc/steamhardware/compat): everything reachable with a controller, the right button pictures, a keyboard on screen for names, readable text and 30 frames a second.

## Build order

Each step ends with something to check. Do them in order.

1. **One game, not a stack of drafts.** Merge the finished branches, so that the demo is built from `main`. *Check: the full test run passes on `main`.*
2. **Desktop build.** Done as a draft on `claude/steam-desktop`. *Still to check: it starts and plays on a real Windows PC.*
3. **Measure the 3D.** Frame times on an ordinary laptop, a gaming PC and a Steam Deck, in the smallest hall and the largest arena. Then quality levels that hold 60 frames a second on a PC and 30 on a Deck. *Check: numbers in this page from real machines.*
4. **Controller from start to finish.** The game's own questions in place of the system's pop-ups, button pictures that match the controller, names typed with a controller, text of at least 12 pixels in the desktop game. *Check: a month played with a controller and nothing else.*
5. **The first hour.** Ringmaster teaches the first show as you book it. Take out or finish every page that says "Prototype". *Check: someone who has never seen it runs a show without help.*
6. **The demo.** Suggested size: found a promotion, run the first month, and end on the first special event. All the ready-made world shows to watch as well. The career carries on in the full game. *Check: it cannot be played past the end, and the full game opens its save.*
7. **Store page and trailer.** Screenshots and a trailer of about a minute from the real game, the art sizes above, the description and the AI statement. *Check: every claim on the page is something a player can do.*
8. **Steam itself.** Cloud saves, the overlay and achievements. Needs the account from the list below. Valve says [the overlay does not suit games built on a browser](https://partner.steamgames.com/doc/features/overlay), so try it first and do not promise it until it works.
9. **Wrestling, all the way through.** Better bodies, moves and crowds carry on beside every step above. They are what the trailer sells.

June's Next Fest means a demo that is ready by early May. If steps 3 to 6 are not done by the middle of April, October is the better one, because a game only gets one.

## What only the owner can do

- Open the Steam account, pay the fee, and give Valve bank, tax and identity details.
- Decide whether the code and art stay public. The repository can be read by anyone today, and it has no licence that says what they may do with it. Making it private before selling the game is the safer choice.
- Have the name checked. "Ringmaster" is an ordinary word with a history in wrestling, and other games may use it. "Rookie Quest: Ringmaster" is more distinctive. Ask a lawyer, not this page.
- Approve what is said about AI, the price, the release date and every public page.
- Play it on real machines.

## Consoles

None of the consoles was found to run a game built on a browser. The Windows build goes to Steam as it is. A console version means moving the game into an engine that consoles support, such as [Godot through a porting company](https://godotengine.org/consoles/). [Vampire Survivors](https://news.xbox.com/en-us/2023/04/13/vampire-survivors-dlc-2-launch/) also began as a browser game and was rebuilt for Xbox. That is months of work, so it should wait until people are wishlisting and playing the demo.

| | To join |
| --- | --- |
| Nintendo | A person can [register free](https://developer.nintendo.com/faq) and then ask for Switch. It is [not taking requests for Switch 2](https://developer.nintendo.com/web/development/home/developing-for-switch2). The console to build on costs extra |
| Xbox | [Free to apply](https://docs.xbox.com/home/onboarding.md). The form asks for a registered business name |
| PlayStation | Needs [a legal entity](https://register.playstation.net/). Sole traders are accepted in some regions, and which ones was not found |

Two things done now will save work then: rules and saves kept apart from the pages, which is already how they are written, and a controller that can do everything.
