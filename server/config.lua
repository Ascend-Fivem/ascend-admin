PanelConfig = {
    -- Who may open the panel: 'mod', 'admin' or 'god'. Each level includes the ones before it.
    open = 'admin',

    -- Who may do what in it. Everything is checked on the server.
    permissions = {
        ['goto'] = 'admin', -- also GPS marker and teleport to a door
        bring = 'admin',
        heal = 'admin',
        spectate = 'admin',
        kick = 'admin',
        ban = 'admin',
        giveItem = 'admin',
        setJob = 'admin',
        vehicles = 'admin',
        explode = 'god',
        doors = 'god', -- same as /newdoor
    },

    -- Most characters to list on the Characters page, the ones played last first
    maxCharacters = 2000,

    -- Job vehicles are only known by the first four letters of their plate
    jobPlates = {
        LSPD = 'police',
        ZULU = 'police',
        AMBU = 'ambulance',
        LIFE = 'ambulance',
        MECH = 'mechanic',
        TAXI = 'taxi',
        TOWR = 'tow',
        TRUK = 'trucker',
        WZNW = 'reporter',
        ASCE = 'garbage', -- the garbage job sets "ascend-" and a number
        BUS1 = 'bus', BUS2 = 'bus', BUS3 = 'bus', BUS4 = 'bus', BUS5 = 'bus',
        BUS6 = 'bus', BUS7 = 'bus', BUS8 = 'bus', BUS9 = 'bus',
    },
}
