declare module "google-play-scraper" {
  type Options = { country: string; lang: string; requestOptions: object };
  const google: {
    app(options: Options & { appId: string }): Promise<{ appId: string; title: string; version?: string;
      updated?: number; developer?: string; icon?: string }>;
    search(options: Options & { term: string; num: number }): Promise<{ appId: string }[]>;
  };
  export default google;
}
