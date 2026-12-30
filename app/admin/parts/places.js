// Common stops so the owner can add one by name. Any other place can be pasted from Google Maps.
export const places = Object.entries({
  Chennai: [13.083, 80.27], Mahabalipuram: [12.617, 80.193], Puducherry: [11.934, 79.83], Tirupati: [13.628, 79.419], Kanchipuram: [12.834, 79.704],
  Yercaud: [11.775, 78.209], Yelagiri: [12.58, 78.638], Ooty: [11.41, 76.695], Kodaikanal: [10.238, 77.489], Coonoor: [11.353, 76.795], Madurai: [9.925, 78.12],
  Rameswaram: [9.288, 79.313], Kanyakumari: [8.088, 77.538], Bengaluru: [12.972, 77.594], Mysuru: [12.296, 76.639], Madikeri: [12.424, 75.738], Hampi: [15.335, 76.46],
  Munnar: [10.089, 77.06], Alappuzha: [9.498, 76.339], Kochi: [9.931, 76.267], Thekkady: [9.603, 77.161], Wayanad: [11.685, 76.132], Goa: [15.491, 73.828],
  Hyderabad: [17.385, 78.487], Mumbai: [19.076, 72.878], Delhi: [28.614, 77.209], Agra: [27.177, 78.008], Jaipur: [26.912, 75.787], Udaipur: [24.585, 73.713],
  Jodhpur: [26.239, 73.024], Jaisalmer: [26.916, 70.908], Varanasi: [25.318, 82.974], Rishikesh: [30.087, 78.268], Haridwar: [29.946, 78.164], Shimla: [31.105, 77.173],
  Manali: [32.243, 77.189], Dharamshala: [32.219, 76.323], Amritsar: [31.634, 74.872], Srinagar: [34.084, 74.797], Gulmarg: [34.048, 74.38], Leh: [34.153, 77.577],
  Darjeeling: [27.041, 88.266], Gangtok: [27.331, 88.614], Shillong: [25.579, 91.893], Guwahati: [26.145, 91.736], 'Sri Vijaya Puram': [11.667, 92.736],
  'Swaraj Dweep': [12.028, 92.988], 'Shaheed Dweep': [11.833, 93.05], Kathmandu: [27.717, 85.324], Pokhara: [28.209, 83.986], Thimphu: [27.472, 89.639], Paro: [27.429, 89.417],
  Colombo: [6.927, 79.861], Kandy: [7.291, 80.634], Malé: [4.175, 73.509], Bangkok: [13.756, 100.502], Pattaya: [12.923, 100.882], Phuket: [7.88, 98.392], Krabi: [8.086, 98.906],
  'Chiang Mai': [18.788, 98.985], Singapore: [1.29, 103.852], 'Kuala Lumpur': [3.139, 101.687], Langkawi: [6.35, 99.8], Penang: [5.414, 100.329], Bali: [-8.409, 115.189],
  Hanoi: [21.028, 105.834], 'Ha Long Bay': [20.91, 107.184], 'Da Nang': [16.054, 108.202], 'Ho Chi Minh City': [10.823, 106.63], 'Siem Reap': [13.367, 103.845],
  'Hong Kong': [22.319, 114.169], Dubai: [25.205, 55.271], 'Abu Dhabi': [24.454, 54.377], Muscat: [23.588, 58.383], Doha: [25.285, 51.531], Tbilisi: [41.715, 44.827], Baku: [40.409, 49.867],
});
// Accepts "12.97, 77.59" or a full Google Maps link that contains coordinates.
export function readCoordinates(text) {
  const m = text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || text.match(/(-?\d{1,2}(?:\.\d+)?)\s*(?:,|%2C)\s*(-?\d{1,3}(?:\.\d+)?)/);
  if (!m) return null;
  const [lat, lng] = [+m[1], +m[2]];
  return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
