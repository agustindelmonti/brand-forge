`POST /placement` is too slow: it checks every candidate even when a good one is right next to the anchor. Make it at least 5
times faster for boards of 200 obstacles where a free position inside the visible area exists near the anchor. The answers must
stay exactly the same in every case, ties included (`SPEC.md` defines them).
