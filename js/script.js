// Captions. For each shot: [from, to, place, line], in seconds after the shot begins.
window.UNIVERSE_SCRIPT = {
  earth: [
    [4.5, 11.5, 'Earth', '12,742 kilometres across. To scale, the air you can breathe is thinner than the skin of an apple.'],
    [17, 26, '', 'Everyone you have ever heard of lived here.']],
  eclipse: [[9.5, 17, 'The Moon', '400 times smaller than the Sun and 400 times closer. So, for a few minutes, it fits.']],
  sun: [[2.5, 11, 'The Sun', 'Every second it turns four million tonnes of itself into light.']],
  jupiter: [[2, 10.5, 'Jupiter', 'The red storm is wider than Earth. It has been turning for at least 190 years.']],
  saturn: [
    [2, 8.5, 'Saturn', 'Rings 280,000 kilometres wide and, in most places, about ten metres thick.'],
    [12.5, 18.5, '', 'Cassini saw it this way in 2013. The blue dot is Earth.']],
  helix: [
    [1.5, 5.5, 'The solar system', 'This is how it is usually drawn.'],
    [7.5, 16.5, '', 'But the Sun is moving too, at about 230 kilometres a second. Nothing here has ever been in the same place twice.']],
  nebula: [[2.5, 12, 'A stellar nursery', 'Pillars of dust, light-years tall. Inside them, gravity is switching on new stars.']],
  nova: [
    [1, 5.4, 'A dying star', 'The oxygen you are breathing was made in stars that died like this.'],
    [12.5, 21.5, 'Pulsar', 'What is left is the size of a city. A teaspoon of it weighs billions of tonnes.']],
  galaxy: [
    [2, 9, 'The Milky Way', 'At least 100 billion stars, seen from inside.'],
    [16, 24.5, '', 'Nearly every star you can see with your own eyes is inside this small circle.']],
  collision: [
    [2.5, 10.5, 'Andromeda', 'It is heading our way at 110 kilometres a second. Recent models give even odds of a collision within ten billion years.'],
    [12.5, 19, '', 'If the galaxies do meet, almost no stars will touch.']],
  waves: [
    [2, 10, 'Two black holes', 'Each turn shakes space itself.'],
    [13.4, 18.6, '', 'In 2015 a wave like this one crossed Earth. It moved our detectors by a few thousandths of the width of a proton.']],
  hole: [
    [3, 12.5, 'Supermassive black hole', 'The arch is not above it. That is the far side of the disc, its light bent over the top.'],
    [18, 26, '', 'The largest known weigh tens of billions of Suns.'],
    [33, 40, '', 'Closer in, the whole sky shrinks to a circle.']],
  bang: [
    [.6, 3.7, '', 'No one knows what is in here.'],
    [6.2, 9.7, 'The beginning', '13.8 billion years ago. Everything, everywhere, hot enough to glow.'],
    [10.2, 14.8, '', 'This is the oldest light there is. Some of it still reaches Earth as static on old televisions.']],
  web: [
    [3.5, 12.5, 'The cosmic web', 'Gravity, left alone for 13.8 billion years. This shape was computed, not drawn.'],
    [16, 26, '', 'Every thread is made of galaxies and dark matter. Some run for hundreds of millions of light-years.']],
  all: [
    [3, 10.5, 'The observable universe', '93 billion light-years across. The edge is only as far as we can see.'],
    [12.5, 18.5, '', 'What is outside it? No one knows.']],
  home: [[5, 13, '', 'Somewhere in there, someone is looking up.']]
};
{
  const all = window.UNIVERSE_TIMELINE.flatMap(s => (window.UNIVERSE_SCRIPT[s.id] || []).map(c => ({ from: s.at + c[0], to: s.at + c[1], place: c[2], line: c[3] })));
  // The caption on screen at film time t, with its opacity.
  window.UNIVERSE_CAPTION = t => {
    const c = all.find(c => t >= c.from && t < c.to); if (!c) return null;
    return { ...c, a: Math.min(1, (t - c.from) / .9, (c.to - t) / .7) };
  };
}
