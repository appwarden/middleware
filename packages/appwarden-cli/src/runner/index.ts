import { Command, Help } from "commander"
import { cli, domainsViewCommand, syncCommand } from "../commands"
import { setDebug } from "../utils/debug"
import { CLI_VERSION } from "../version"

type CommandDefinition = {
  command: string
  description: string
  options: string[]
  action: (args: Record<string, unknown>) => Promise<void> | void
  /**
   * Registers `command` as a subcommand of this one, so `appwarden domains view` reads as a nested
   * command rather than a `domains` command taking a literal `view` argument. A multi-word
   * `command` string does not nest: commander takes the first word as the name and the rest as
   * arguments, which is what put `<view>` in the usage line.
   */
  parent?: { command: string; description: string }
}

const getParentCommand = (
  program: Command,
  parent: NonNullable<CommandDefinition["parent"]>,
) =>
  program.commands.find((existing) => existing.name() === parent.command) ??
  program.command(parent.command).description(parent.description)

const registerCommand = (program: Command, cmd: CommandDefinition) => {
  const parent = cmd.parent ? getParentCommand(program, cmd.parent) : program
  const commandInstance = parent
    .command(cmd.command)
    .description(cmd.description)

  // Add all options from the command.options array
  for (let i = 0; i < cmd.options.length; i += 2) {
    commandInstance.option(cmd.options[i], cmd.options[i + 1])
  }

  // commander calls an action as `(…positionalArgs, options, command)`. Every command here reads
  // one bag of values, so the positional arguments are spread by name and the options bag — which
  // commander always passes second-to-last — is merged over them.
  commandInstance.action((...call: unknown[]) => {
    const options = call[call.length - 2] as Record<string, unknown>
    const positional: Record<string, unknown> = {}
    commandInstance.registeredArguments.forEach((argument, index) => {
      positional[argument.name()] = call[index]
    })

    return cmd.action({ ...positional, ...options })
  })
}

// ANSI color codes that work on every supported Node version. Respect NO_COLOR.
const ansiColors = {
  cyan: "\u001b[36m",
  blue: "\u001b[34m",
  reset: "\u001b[0m",
} as const

const isColorDisabled = () => process.env.NO_COLOR !== undefined

const colorize = (color: keyof typeof ansiColors, text: string): string => {
  if (isColorDisabled()) {
    return text
  }
  return `${ansiColors[color]}${text}${ansiColors.reset}`
}

// Accessible palette that works on both dark and light terminal backgrounds
const palette = {
  title: "cyan",
  commandText: "blue",
} as const

class AppwardenHelp extends Help {
  styleTitle = (str: string): string => colorize(palette.title, str)
  styleCommandText = (str: string): string => colorize(palette.commandText, str)
  styleCommandDescription = (str: string): string => str

  formatHelp = (cmd: Command, helper: Help): string => {
    const termWidth = helper.padWidth(cmd, helper)
    const helpWidth = helper.helpWidth || 80
    const itemIndentWidth = 2
    const itemSeparatorWidth = 2

    const formatItem = (
      term: string,
      description: string | undefined,
    ): string => {
      if (!description) {
        return this.styleCommandText(term)
      }

      const paddedPlainTerm = term.padEnd(termWidth + itemSeparatorWidth)
      const fullText = `${paddedPlainTerm}${this.styleCommandDescription(description)}`
      const wrapped = helper.wrap(
        fullText,
        helpWidth - itemIndentWidth,
        termWidth + itemSeparatorWidth,
      )
      const lines = wrapped.split("\n")
      const coloredTerm = this.styleCommandText(term)
      lines[0] = coloredTerm + lines[0].slice(term.length)
      return lines.join("\n")
    }

    const formatList = (textArray: string[]): string => {
      return textArray.join("\n").replace(/^/gm, " ".repeat(itemIndentWidth))
    }

    const output: string[] = []

    // Usage
    output.push(this.styleTitle(`Usage: ${helper.commandUsage(cmd)}`), "")

    // Description
    const commandDescription = helper.commandDescription(cmd)
    if (commandDescription.length > 0) {
      output.push(
        helper.wrap(
          this.styleCommandDescription(commandDescription),
          helpWidth,
          0,
        ),
        "",
      )
    }

    // Arguments
    const argumentList = helper.visibleArguments(cmd).map((argument) => {
      return formatItem(
        helper.argumentTerm(argument),
        helper.argumentDescription(argument),
      )
    })
    if (argumentList.length > 0) {
      output.push(this.styleTitle("Arguments:"), formatList(argumentList), "")
    }

    // Options
    const optionList = helper.visibleOptions(cmd).map((option) => {
      return formatItem(
        helper.optionTerm(option),
        helper.optionDescription(option),
      )
    })
    if (optionList.length > 0) {
      output.push(this.styleTitle("Options:"), formatList(optionList), "")
    }

    // Global Options
    if (helper.showGlobalOptions) {
      const globalOptionList = helper
        .visibleGlobalOptions(cmd)
        .map((option) => {
          return formatItem(
            helper.optionTerm(option),
            helper.optionDescription(option),
          )
        })
      if (globalOptionList.length > 0) {
        output.push(
          this.styleTitle("Global Options:"),
          formatList(globalOptionList),
          "",
        )
      }
    }

    // Commands
    const commandList = helper.visibleCommands(cmd).map((subCmd) => {
      return formatItem(
        helper.subcommandTerm(subCmd),
        helper.subcommandDescription(subCmd),
      )
    })
    if (commandList.length > 0) {
      output.push(this.styleTitle("Commands:"), formatList(commandList), "")
    }

    return output.join("\n")
  }
}

export async function runner() {
  const program = new Command()
    .name(cli.name)
    .description(cli.description)
    .version(CLI_VERSION)
    .option("--debug", "Enable debug output")
    .hook("preAction", (thisCommand) => {
      setDebug(!!thisCommand.opts().debug)
    })

  program.configureHelp(new AppwardenHelp())

  registerCommand(program, syncCommand)
  registerCommand(program, domainsViewCommand)

  // `parse` would return before a command's async action settles, so a rejection
  // would never reach the caller's `.catch` — and every command here is async.
  await program.parseAsync(process.argv)
}
