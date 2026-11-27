// Fictional demo time entries for the last few days. All projects are made up.
window.makeDemoEntries = (now) => {
  const day = (daysAgo, h, m) => {
    const d = new Date(now);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysAgo, h, m).getTime();
  };
  const entry = (id, project, description, daysAgo, from, to) => ({
    id: `demo-${id}`, project, description,
    start: day(daysAgo, from[0], from[1]), end: day(daysAgo, to[0], to[1])
  });
  return [
    entry(1, "Demo: Juniper Street Bakery website", "Homepage design, first round", 0, [9, 0], [11, 15]),
    entry(2, "Demo: Juniper Street Bakery website", "Menu page layout", 1, [13, 30], [16, 0]),
    entry(3, "Demo: Juniper Street Bakery website", "Kickoff call and site plan", 2, [10, 0], [11, 0]),
    entry(4, "Demo: Harbor Light Yoga booking page", "Booking form and calendar setup", 1, [9, 15], [12, 0]),
    entry(5, "Demo: Harbor Light Yoga booking page", "Client feedback changes", 0, [14, 0], [15, 20]),
    entry(6, "Demo: Monthly maintenance", "Plugin updates and backups, 3 sites", 3, [16, 0], [17, 10])
  ];
};
