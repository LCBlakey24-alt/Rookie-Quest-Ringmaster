// The parts of the ring that are sold one at a time, its four sides and its four
// posts: whose each one is, and whether it is printed or a screen. Free of the
// renderer, so the match, the booking board and the Arena Workshop agree.
//
// They are numbered as in ring-spots.mjs: from above, clockwise from the side by the
// stage. The third side faces the main camera, and post 1 stands between sides 1 and 2.
import { hasArt } from "./ring-art.mjs";

export const partNames = {
  ring: {
    1: "By the stage",
    2: "Right of the camera",
    3: "Facing the main camera",
    4: "Left of the camera",
  },
  posts: { 1: "Back right", 2: "Front right", 3: "Front left", 4: "Back left" },
};
// As the main camera sees them best, nearest first.
export const partOrder = { ring: [3, 1, 2, 4], posts: [3, 2, 1, 4] };
// The ring's own lists start with the side that faces the main camera, and with the
// post at the left of it, and run the other way round.
const scene = [3, 2, 1, 4];

const bought = (show, place) => (place === "ring" ? show.apron : show.posts);
// What each part is made of, by its number: "cloth" for anything printed, "scroll" or "still".
const made = (show, place) => show.arena?.[place === "ring" ? "apron" : "posts"];

// Every brand with a part of its own, once each, the one seen best first.
export const partBrands = (owners, place) =>
  partOrder[place]
    .map((n) => owners?.[n])
    .filter((brand, i, all) => hasArt(brand) && all.findIndex((other) => other?.id === brand.id) === i);

/*
  One entry for each part, in the ring's own order: { n, brand, face }.
  `show.apron` and `show.posts` are who has bought which, as { n: brand }, and
  `show.arena.apron` and `show.arena.posts` what each is made of. `electronic` is
  whether the ring has those screens at all. A face is
    cloth      printed, on cloth or on a post's cover
    scroll     a screen with the sponsor's name running along it
    still      a screen that holds one picture
    programme  a screen that follows the show: the match, the entrances, the winner
  In a show from before they were sold one by one the ring sponsor has two sides and
  another brand every post, or they take turns with everything else on the screens.
*/
export function partFaces(place, show, electronic) {
  const sold = bought(show, place),
    choice = made(show, place),
    before = place === "ring" ? show.ringSponsor : show.sponsors?.posts;
  return scene.map((n) => {
    const one = sold ? sold[n] : place === "posts" || n % 2 ? before : null,
      brand = hasArt(one) ? one : null;
    if (!electronic || choice?.[n] === "cloth") return { n, brand, face: "cloth" };
    if (!sold && !choice) return { n, brand: null, face: "programme" };
    if (choice?.[n] === "still") return { n, brand, face: "still" };
    return { n, brand, face: brand ? "scroll" : "programme" };
  });
}
