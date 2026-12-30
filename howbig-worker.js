export default {
  fetch(request, env) {
    const { hostname, pathname } = new URL(request.url);
    const isGame = pathname === "/howbig" ||
      pathname === "/howbig.html" ||
      pathname.startsWith("/howbig/");

    if (isGame && hostname !== "jerrod.ca") {
      return new Response(null, { status: 404 });
    }

    return env.ASSETS.fetch(request);
  },
};
