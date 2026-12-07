{ pkgs, ... }:
{
  packages = [ pkgs.biome ];

  languages.javascript = {
    enable = true;
    package = pkgs.nodejs_26;
    pnpm.enable = true;
  };

  git-hooks.hooks = {
    pre-commit-checks = {
      enable = true;
      name = "pre-commit checks";
      entry = "pnpm format:check && pnpm lint && pnpm typecheck";
      pass_filenames = false;
      stages = [ "pre-commit" ];
    };

    pre-push-checks = {
      enable = true;
      name = "pre-push checks";
      entry = "pnpm smoke-test && pnpm build";
      pass_filenames = false;
      stages = [ "pre-push" ];
    };
  };
}
