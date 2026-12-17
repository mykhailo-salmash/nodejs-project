{ pkgs, ... }:
{
  packages = [ pkgs.biome ];

  languages.javascript = {
    enable = true;
    package = pkgs.nodejs_24;
    pnpm.enable = true;
  };

  git-hooks = {
    excludes = [ "\\.md$" ];

    hooks = {
      pre-commit-checks = {
        enable = true;
        name = "pre-commit checks";
        entry = "pnpm check";
        pass_filenames = false;
        stages = [ "pre-commit" ];
      };

      pre-push-checks = {
        enable = true;
        name = "pre-push checks";
        entry = "pnpm prepush";
        pass_filenames = false;
        stages = [ "pre-push" ];
      };
    };
  };
}
