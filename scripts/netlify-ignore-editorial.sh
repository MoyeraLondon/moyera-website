#!/bin/sh
# Netlify ignore convention: 0 skips the build; 1 continues it. Netlify runs
# this from the repository base directory before project dependencies exist.

# BRANCH is the deployed branch; HEAD is the source branch of a pull request.
# Match branch identities, not substrings in unrelated branch names.
for ref in "${BRANCH-}" "${HEAD-}"; do
  case "$ref" in
    moyera-editorial|refs/heads/moyera-editorial|origin/moyera-editorial|refs/remotes/origin/moyera-editorial)
      exit 0
      ;;
  esac
done

# Missing hosted Git metadata makes it impossible to identify a private branch.
if [ "${NETLIFY-}" = "true" ] && [ -z "${BRANCH-}" ]; then
  exit 0
fi
if { [ "${PULL_REQUEST-}" = "true" ] || [ "${CONTEXT-}" = "deploy-preview" ]; } && [ -z "${HEAD-}" ]; then
  exit 0
fi

# Missing directories are expected. Unexpected file types, symlinks and errors
# are uncertain and therefore skip the build. Never print private names/content.
if [ ! -r . ] || [ ! -x . ] || [ -L content ]; then
  exit 0
fi
if [ ! -e content ]; then
  exit 1
fi
if [ ! -d content ] || [ ! -r content ] || [ ! -x content ]; then
  exit 0
fi

for dir in content/insights-editorial content/insights-private-media content/flagship-private-media; do
  if [ -L "$dir" ]; then
    exit 0
  fi
  if [ ! -e "$dir" ]; then
    continue
  fi
  if [ ! -d "$dir" ] || [ ! -r "$dir" ] || [ ! -x "$dir" ]; then
    exit 0
  fi

  # Capture find directly, without a pipeline that could hide an error or
  # trigger SIGPIPE. Only a zero-byte regular .gitkeep is harmless; no symlinks are followed.
  if ! entry=$(find "$dir" -mindepth 1 -maxdepth 1 ! \( -name .gitkeep -type f -size 0c \) -print -quit 2>/dev/null); then
    exit 0
  fi
  if [ -n "$entry" ]; then
    exit 0
  fi
done

# Homepage and flagship changes may also be editorial-only. Conservatively
# skip when their saved editorial baselines differ from production; the build
# guard remains authoritative and is also run for build hooks.
if [ -L content/editorial ]; then
  exit 0
fi
for name in flagship-programmes.json cms-home.json; do
  public="content/$name"
  editorial="content/editorial/$name"
  if [ -e "$public" ] || [ -e "$editorial" ] || [ -L "$public" ] || [ -L "$editorial" ]; then
    if [ -L "$public" ] || [ -L "$editorial" ] || [ ! -f "$public" ] || [ ! -f "$editorial" ] || ! cmp -s "$public" "$editorial"; then
      exit 0
    fi
  fi
done

exit 1
