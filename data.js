const tiers = [
  { price: 500_000, stars: 3, vehicle: "Motor sewaan" },
  { price: 1_000_000, stars: 4, vehicle: "Mobil sewaan" },
  { price: 1_500_000, stars: 5, vehicle: "Mobil sewaan" },
];

const tripsByCity = {
  Jakarta: [
    ["Jelajah Ancol", "Gratis tiket masuk Ancol"],
    ["Seru di Dufan", "Gratis tiket masuk Ancol + Dufan"],
    ["Liburan Pulau Seribu", "Gratis tiket masuk Ancol + Pulau Seribu"],
  ],
  Bandung: [
    ["Santai di Orchid Forest", "Gratis tiket masuk Orchid Forest"],
    ["Seru di Trans Studio", "Gratis tiket masuk Trans Studio"],
    ["Sunrise di Gunung Putri", "Sunrise trip Gunung Putri Lembang"],
  ],
};

export const packagesByCity = Object.fromEntries(
  Object.entries(tripsByCity).map(([city, trips]) => [
    city,
    trips.map(([name, attraction], index) => {
      const { price, stars, vehicle } = tiers[index];
      return {
        id: `${city.toLowerCase()}-${stars}`,
        name,
        city,
        duration: "1 Hari 1 Malam",
        price,
        stars,
        privileges: ["Hotel + sarapan", vehicle, attraction, "Makan malam"],
      };
    }),
  ]),
);
