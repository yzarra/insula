// Apply a beat background to the page
function applyBackground(imagePath) {
  if (imagePath) {
    document.body.style.backgroundImage = `url(${resolveAsset(imagePath)})`;
    document.body.style.backgroundSize = "cover";
    document.body.style.backgroundPosition = "center";
    document.body.style.backgroundRepeat = "no-repeat";
    document.body.style.backgroundAttachment = "fixed";
  } else {
    document.body.style.backgroundImage = "";
  }
}

// Resolve reaction groups based on the current state
function resolveReactionGroups(reaction, state) {
  if (!reaction) return [];
  const groups = [];
  reaction.forEach(item => {
    if (Array.isArray(item)) {
      groups.push(item);
    } else if (item && item.if) {
      if (state[item.if]) groups.push(...item.then);
    }
  });
  return groups;
}

// Play click-through groups for the text element
function playClickThroughGroups(textEl, clickTarget, groups, onComplete, onGroupChange) {
  let groupIndex = 0;
  let lineIndex = 0;

  function appendLine(text) {
    const p = document.createElement("p");
    p.textContent = text;
    textEl.appendChild(p);
  }

  function showCurrentLine() {
    onGroupChange?.(groupIndex);
    appendLine(groups[groupIndex][lineIndex]);
  }

  showCurrentLine();

  clickTarget.onclick = () => {
    const currentGroup = groups[groupIndex];

    if (lineIndex < currentGroup.length - 1) {
      lineIndex++;
      appendLine(currentGroup[lineIndex]);
    } else {
      groupIndex++;
      lineIndex = 0;

      if (groupIndex >= groups.length) {
        clickTarget.onclick = null;
        onComplete();
      } else {
        textEl.innerHTML = "";
        showCurrentLine();
      }
    }
  };
}