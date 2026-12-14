const format = new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Dar_es_Salaam'});
export const todayEAT = () => format.format(new Date());
