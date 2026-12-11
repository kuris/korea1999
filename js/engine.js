(function (global) {
  'use strict';

  var STORAGE_KEY = 'korea1999_save_v1';

  function StoryEngine(episodeData) {
    this.data = episodeData;
    this.state = null;
    this.lastDeltas = { hp: 0, sanity: 0, money: 0 };
  }

  StoryEngine.prototype.createFreshState = function () {
    var init = this.data.initialState;
    var firstNodeId = Object.keys(this.data.nodes)[0];
    var firstNode = this.data.nodes[firstNodeId];
    return {
      episodeId: this.data.episodeId,
      currentNodeId: firstNodeId,
      hp: init.hp,
      sanity: init.sanity,
      money: init.money,
      abilities: Object.assign({}, init.abilities),
      items: init.items.slice(),
      flags: {},
      notebookLogs: firstNode && firstNode.notebookLog ? [firstNode.notebookLog] : [],
      endingId: null,
      updatedAt: Date.now()
    };
  };

  StoryEngine.prototype.loadOrStart = function () {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.episodeId === this.data.episodeId && this.data.nodes[parsed.currentNodeId]) {
          this.state = parsed;
          return this.state;
        }
      }
    } catch (e) {
      // ignore corrupted save
    }
    this.state = this.createFreshState();
    this.save();
    return this.state;
  };

  StoryEngine.prototype.restart = function () {
    this.state = this.createFreshState();
    this.lastDeltas = { hp: 0, sanity: 0, money: 0 };
    this.save();
    return this.state;
  };

  StoryEngine.prototype.save = function () {
    try {
      this.state.updatedAt = Date.now();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      // ignore storage errors
    }
  };

  StoryEngine.prototype.getCurrentNode = function () {
    return this.data.nodes[this.state.currentNodeId];
  };

  StoryEngine.prototype.checkChoiceAvailable = function (choice) {
    var req = choice.requires;
    if (!req) return { ok: true, reason: '' };

    if (req.money && this.state.money < req.money) {
      return { ok: false, reason: '소지금 ' + req.money.toLocaleString() + '원 필요' };
    }
    if (req.item && this.state.items.indexOf(req.item) === -1) {
      var itemDef = this.data.itemDefs[req.item];
      return { ok: false, reason: (itemDef ? itemDef.name : req.item) + ' 필요' };
    }
    if (req.ability) {
      var keys = Object.keys(req.ability);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var need = req.ability[k];
        if ((this.state.abilities[k] || 0) < need) {
          var ab = this.data.abilityDefs[k];
          return { ok: false, reason: (ab ? ab.name : k) + ' ' + need + '+ 필요' };
        }
      }
    }
    if (req.flag && !this.state.flags[req.flag]) {
      return { ok: false, reason: '단서 필요' };
    }
    return { ok: true, reason: '' };
  };

  StoryEngine.prototype.applyEffects = function (effects) {
    var dHp = 0;
    var dSanity = 0;
    var dMoney = 0;
    if (!effects) return { hp: 0, sanity: 0, money: 0 };

    if (typeof effects.hp === 'number') {
      var nextHp = Math.max(0, Math.min(100, this.state.hp + effects.hp));
      dHp = nextHp - this.state.hp;
      this.state.hp = nextHp;
    }
    if (typeof effects.sanity === 'number') {
      var nextSanity = Math.max(0, Math.min(100, this.state.sanity + effects.sanity));
      dSanity = nextSanity - this.state.sanity;
      this.state.sanity = nextSanity;
    }
    if (typeof effects.money === 'number') {
      var nextMoney = Math.max(0, this.state.money + effects.money);
      dMoney = nextMoney - this.state.money;
      this.state.money = nextMoney;
    }
    if (effects.abilities) {
      var aKeys = Object.keys(effects.abilities);
      for (var i = 0; i < aKeys.length; i++) {
        var k = aKeys[i];
        this.state.abilities[k] = (this.state.abilities[k] || 0) + effects.abilities[k];
      }
    }
    if (effects.addItem && this.state.items.indexOf(effects.addItem) === -1) {
      this.state.items.push(effects.addItem);
    }
    if (effects.consumeItem) {
      this.state.items = this.state.items.filter(function (id) {
        return id !== effects.consumeItem;
      });
    }
    if (effects.setFlag) {
      this.state.flags[effects.setFlag] = true;
    }
    return { hp: dHp, sanity: dSanity, money: dMoney };
  };

  StoryEngine.prototype.choose = function (choiceId) {
    var node = this.getCurrentNode();
    if (!node || !node.choices) return null;

    var chosen = null;
    for (var i = 0; i < node.choices.length; i++) {
      if (node.choices[i].id === choiceId) {
        chosen = node.choices[i];
        break;
      }
    }
    if (!chosen) return null;
    if (!this.checkChoiceAvailable(chosen).ok) return null;

    var delta1 = this.applyEffects(chosen.effects);

    if (this.state.hp <= 0 || this.state.sanity <= 0) {
      this.state.endingId = 'ending_exhausted';
      this.lastDeltas = delta1;
      this.save();
      return this.state;
    }

    this.state.currentNodeId = chosen.next;
    var nextNode = this.getCurrentNode();
    if (nextNode) {
      var delta2 = this.applyEffects(nextNode.effects);
      this.lastDeltas = {
        hp: delta1.hp + delta2.hp,
        sanity: delta1.sanity + delta2.sanity,
        money: delta1.money + delta2.money
      };
      if (nextNode.notebookLog && this.state.notebookLogs.indexOf(nextNode.notebookLog) === -1) {
        this.state.notebookLogs.push(nextNode.notebookLog);
      }
      if (nextNode.ending) {
        this.state.endingId = nextNode.ending;
      }
    } else {
      this.lastDeltas = delta1;
    }

    this.save();
    return this.state;
  };

  global.StoryEngine = StoryEngine;
})(window);
