// A film is a set of ordered shots. Draw callbacks receive global seconds,
// local seconds, and progress (0..1). The last shot ends at duration.
const films={
  desk:{
    title:'One Millimeter', duration:49,
    shots:[
      [0,'The desk',interior],[4.62,'Mercury',interior],[11.10,'Gravity',interior],
      [18.30,'The plunge',underworld],[24.18,'Earth',underworld],[30.67,'Jets',underworld],
      [33.80,'Fracture',finale],[40.09,'Orbit',finale],[45.04,'Return',finale]
    ],
    blur:[[3.92,5.23],[10.73,12.17],[15.5,17.75],[18.23,26.3],[33.6,35.6],[38.65,42.4]],
    cues:[[1.85,'ping'],[4.9,'sweep'],[11.8,'sweep'],[14.62,'ping'],[18.3,'hit'],[25.55,'sweep'],[30.78,'ping'],[34.62,'hit'],[40.7,'sweep'],[46.16,'ping']]
  },
  eclipse:{
    title:'Borrowed Night', duration:10,
    shots:[[0,'Approach',eclipseShot],[3.91,'Totality',eclipseShot],[6.12,'First light',eclipseShot]],
    blur:[[3.5,4.12],[5.91,6.56]],cues:[[.57,'ping'],[3.87,'sweep'],[6.23,'ping'],[8.54,'sweep']]
  }
}
