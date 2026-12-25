package main

// Brand is one logo tile: a streaming service, film studio or TV network.
type Brand struct {
	Slug      string `json:"slug"`
	Name      string `json:"name"`
	Logo      string `json:"logo,omitempty"`
	TMDBID    int    `json:"-"`
	Providers []int  `json:"-"` // TMDB watch provider ids (services only)
	Top10     string `json:"-"` // Streaming Availability service id, when it has a top list
}

// The logo paths and company and network ids follow Silo's own request lists.
var services = []Brand{
	{Slug: "netflix", Name: "Netflix", Logo: "/wwemzKWzjKYJFfCeiB57q3r4Bcm.png", Providers: []int{8, 1796}, Top10: "netflix"},
	{Slug: "prime-video", Name: "Prime Video", Logo: "/ifhbNuuVnlwYy5oXA5VIb2YR8AZ.png", Providers: []int{9}, Top10: "prime"},
	{Slug: "disney-plus", Name: "Disney+", Logo: "/gJ8VX6JSu3ciXHuC2dDGAo2lvwM.png", Providers: []int{337}, Top10: "disney"},
	{Slug: "apple-tv-plus", Name: "Apple TV+", Logo: "/4KAy34EHvRM25Ih8wb82AuGU7zJ.png", Providers: []int{350}, Top10: "apple"},
	{Slug: "paramount-plus", Name: "Paramount+", Logo: "/fi83B1oztoS47xxcemFdPMhIzK.png", Providers: []int{531}},
	{Slug: "hbo-max", Name: "HBO Max", Providers: []int{1899}, Top10: "hbo"},
	{Slug: "now", Name: "NOW", Providers: []int{39, 591}},
	{Slug: "bbc-iplayer", Name: "BBC iPlayer", Providers: []int{38}},
	{Slug: "itvx", Name: "ITVX", Providers: []int{41}},
	{Slug: "channel-4", Name: "Channel 4", Providers: []int{103}},
	{Slug: "hulu", Name: "Hulu", Providers: []int{15}},
	{Slug: "peacock", Name: "Peacock", Providers: []int{386, 387}},
}

var studios = []Brand{
	{Slug: "disney", Name: "Disney", TMDBID: 2, Logo: "/wdrCwmRnLFJhEoH8GSfymY85KHT.png"},
	{Slug: "pixar", Name: "Pixar", TMDBID: 3, Logo: "/1TjvGVDMYsj6JBxOAkUHpPEwLf7.png"},
	{Slug: "marvel-studios", Name: "Marvel Studios", TMDBID: 420, Logo: "/hUzeosd33nzE5MCNsZxCGEKTXaQ.png"},
	{Slug: "warner-bros-pictures", Name: "Warner Bros. Pictures", TMDBID: 174, Logo: "/ky0xOc5OrhzkZ1N6KyUxacfQsCk.png"},
	{Slug: "universal-pictures", Name: "Universal Pictures", TMDBID: 33, Logo: "/8lvHyhjr8oUKOOy2dKXoALWKdp0.png"},
	{Slug: "paramount-pictures", Name: "Paramount Pictures", TMDBID: 4, Logo: "/fycMZt242LVjagMByZOLUGbCvv3.png"},
	{Slug: "sony-pictures", Name: "Sony Pictures", TMDBID: 34, Logo: "/GagSvqWlyPdkFHMfQ3pNq6ix9P.png"},
	{Slug: "20th-century-studios", Name: "20th Century Studios", TMDBID: 127928, Logo: "/h0rjX5vjW5r8yEnUBStFarjcLT4.png"},
	{Slug: "dreamworks", Name: "DreamWorks", TMDBID: 521, Logo: "/kP7t6RwGz2AvvTkvnI1uteEwHet.png"},
	{Slug: "a24", Name: "A24", TMDBID: 41077, Logo: "/1ZXsGaFPgrgS6ZZGS37AqD5uU12.png"},
}

var networks = []Brand{
	{Slug: "netflix", Name: "Netflix", TMDBID: 213, Logo: "/wwemzKWzjKYJFfCeiB57q3r4Bcm.png"},
	{Slug: "disney-plus", Name: "Disney+", TMDBID: 2739, Logo: "/gJ8VX6JSu3ciXHuC2dDGAo2lvwM.png"},
	{Slug: "prime-video", Name: "Prime Video", TMDBID: 1024, Logo: "/ifhbNuuVnlwYy5oXA5VIb2YR8AZ.png"},
	{Slug: "apple-tv-plus", Name: "Apple TV+", TMDBID: 2552, Logo: "/4KAy34EHvRM25Ih8wb82AuGU7zJ.png"},
	{Slug: "hbo", Name: "HBO", TMDBID: 49, Logo: "/tuomPhY2UtuPTqqFnKMVHvSb724.png"},
	{Slug: "bbc-one", Name: "BBC One", TMDBID: 4, Logo: "/mVn7xESaTNmjBUyUtGNvDQd3CT1.png"},
	{Slug: "paramount-plus", Name: "Paramount+", TMDBID: 4330, Logo: "/fi83B1oztoS47xxcemFdPMhIzK.png"},
}

func find(list []Brand, slug string) (Brand, bool) {
	for _, b := range list {
		if b.Slug == slug {
			return b, true
		}
	}
	return Brand{}, false
}
